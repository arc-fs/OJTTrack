import { useEffect, useState } from 'react'
import { apiFetch, apiJson } from './api.js'
import Flash from './Flash.jsx'
import { formatMinutes, roleText } from './format.js'
import ProgressCard from './ProgressCard.jsx'
import { progressText, statusLabel } from './requirements.js'
import { reveal } from './reveal.js'
import TimeLogTable from './TimeLogTable.jsx'

const MAX_REASON = 500   // stored as time_logs.feedback VARCHAR(500)

/**
 * Coordinator "Progress" tab: active placements of your students with their progress.
 * Opening one shows its logs, where a mistaken verification can be undone, and the
 * placement can be confirmed as complete. Un-verify reasons are drafts kept separately
 * from the loaded data, like the review queue's feedback.
 * `request` is set when another tab asked to open a placement: { target: placementId }.
 */
function ProgressPage({ active, request }) {
    const [placements, setPlacements] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(null)
    const [listToken, setListToken] = useState(0)
    const [openId, setOpenId] = useState(null)
    const [details, setDetails] = useState(null)    // { logs, summary } of the open placement
    const [detailError, setDetailError] = useState(null)
    const [detailToken, setDetailToken] = useState(0)
    const [reasons, setReasons] = useState({})      // logId -> un-verify reason draft
    const [unverifyingId, setUnverifyingId] = useState(null)
    const [cancelledId, setCancelledId] = useState(null)   // gets focus back on its "Un-verify…" button
    const [handledRequest, setHandledRequest] = useState(null)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState(null)    // { kind: 'status' | 'alert', text }
    const [requirements, setRequirements] = useState(null)   // { data } | { error } for the open student

    useEffect(() => {
        if (!active) return undefined
        let cancelled = false
        apiFetch('/api/coordinator/placements')
            .then((items) => {
                if (cancelled) return
                setPlacements(items)
                setLoadError(null)
            })
            .catch((err) => !cancelled && setLoadError(err.message))
            .finally(() => !cancelled && setLoading(false))
        return () => { cancelled = true }
    }, [active, listToken])

    useEffect(() => {
        if (!active || openId === null) return undefined
        let cancelled = false
        Promise.all([
            apiFetch(`/api/coordinator/placements/${openId}/time-logs`),
            apiFetch(`/api/coordinator/placements/${openId}/summary`),
        ])
            .then(([logs, summary]) => {
                if (cancelled) return
                setDetails({ logs, summary })
                setDetailError(null)
            })
            .catch((err) => !cancelled && setDetailError(err.message))
        return () => { cancelled = true }
    }, [active, openId, detailToken])

    // The student's requirement summary is loaded on its own: if it fails, the logs and
    // "Complete placement" still work, because requirements never block completion.
    const openStudentId = placements.find((p) => p.placementId === openId)?.studentId ?? null
    useEffect(() => {
        if (!active || openStudentId === null) return undefined
        let cancelled = false
        apiFetch(`/api/coordinator/students/${openStudentId}/requirements`)
            .then((data) => !cancelled && setRequirements({ data }))
            .catch((err) => !cancelled && setRequirements({ error: err.message }))
        return () => { cancelled = true }
    }, [active, openStudentId, detailToken])

    function reloadAll() {
        setListToken((t) => t + 1)
        setDetailToken((t) => t + 1)
    }

    function open(placementId) {
        setMessage(null)
        setDetails(null)
        setDetailError(null)
        setRequirements(null)
        setUnverifyingId(null)
        setCancelledId(null)
        setOpenId(placementId)
        // Re-opening the same placement ("Reload") doesn't change openId, and React only
        // re-runs an effect when a dependency changes, so bump the token to force the fetch.
        setDetailToken((t) => t + 1)
    }

    // React's pattern for reacting to a changed prop: adjust state while rendering, once.
    if (request && request !== handledRequest) {
        setHandledRequest(request)
        open(request.target)
    }

    async function unverify(log) {
        const reason = (reasons[log.id] ?? '').trim()
        if (!reason) {
            setMessage({ kind: 'alert', text: 'Give a reason so the student knows what to fix.' })
            return
        }
        setBusy(true)
        setMessage(null)
        try {
            await apiJson(`/api/coordinator/time-logs/${log.id}/unverify`, 'POST', { version: log.version, reason })
            setReasons((prev) => {
                const next = { ...prev }
                delete next[log.id]
                return next
            })
            setUnverifyingId(null)
            setMessage({ kind: 'status', text: `Returned the log for ${log.logDate} to the student with your reason.` })
            reloadAll()
        } catch (err) {
            setMessage({ kind: 'alert', text: err.message })   // reason draft is kept
            if (err.status === 409) reloadAll()
        } finally {
            setBusy(false)
        }
    }

    async function complete(placement) {
        if (!window.confirm(`Confirm completion for ${placement.studentName} at ${placement.companyName}? `
            + 'This can’t be undone in the app.')) return
        setBusy(true)
        setMessage(null)
        try {
            await apiJson(`/api/coordinator/placements/${placement.placementId}/complete`, 'POST', {})
            setOpenId(null)
            setDetails(null)
            setMessage({ kind: 'status',
                text: `Completed ${placement.studentName}'s placement. It no longer appears under active placements.` })
            setListToken((t) => t + 1)
        } catch (err) {
            setMessage({ kind: 'alert', text: err.message })   // e.g. logs still pending
            if (err.status === 409) reloadAll()
        } finally {
            setBusy(false)
        }
    }

    if (loading) return <p className="loading" role="status">Loading…</p>
    if (loadError) return <p role="alert">Could not load placements: {loadError}</p>

    const opened = placements.find((p) => p.placementId === openId)
    const summary = details?.summary
    const canComplete = summary && summary.requirementReached && summary.pendingCount === 0
    const completeHint = !summary ? ''
        : summary.pendingCount > 0 ? `${summary.pendingCount} log(s) still pending: verify or return them first`
            : !summary.requirementReached ? `${formatMinutes(summary.remainingMinutes)} of verified hours still needed`
                : ''
    // The heading appears with the content, so each Open scrolls to a filled panel.
    const openedHeading = opened && (
        <h2 ref={reveal} tabIndex={-1} className="reveal-target">
            {opened.studentName} at {opened.companyName} · {roleText(opened.role)}
        </h2>
    )

    return (
        <div>
            <h1>Progress</h1>
            {message && (
                <Flash key={message.text} kind={message.kind} takesFocus={message.kind === 'status'}>
                    {message.text}
                </Flash>
            )}

            {placements.length === 0 ? <p className="empty">No active placements.</p> : (
                // card-list / card-title / card-actions only change the phone layout; actions come last
                <ul className="card-list">
                    {placements.map((p) => (
                        <li key={p.placementId}>
                            <strong className="card-title">{p.studentName}</strong> · {p.companyName} ·{' '}
                            {roleText(p.role)} · {p.requiredHours} h required
                            <ProgressCard summary={p.progress} completionNote="Ready for you to confirm completion." />
                            <div className="card-actions">
                                <button type="button" disabled={busy} onClick={() => open(p.placementId)}>
                                    {p.placementId === openId ? 'Reload' : 'Open'}
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {opened && (
                <section aria-label="Open placement">
                    {detailError ? <>{openedHeading}<p role="alert">Could not load this placement: {detailError}</p></>
                        : !details ? <p className="loading" role="status">Loading…</p> : (
                        <>
                            {openedHeading}
                            <ProgressCard summary={summary} completionNote="Ready for you to confirm completion." />
                            <button type="button" data-variant="primary" disabled={!canComplete || busy}
                                    title={completeHint} onClick={() => complete(opened)}>
                                Complete placement
                            </button>
                            {!canComplete && completeHint && <span> {completeHint}.</span>}
                            <RequirementsSummary state={requirements} />

                            <TimeLogTable
                                logs={details.logs}
                                renderActions={(log) => log.status === 'VERIFIED' && (
                                    unverifyingId === log.id ? (
                                        <div>
                                            <label htmlFor={`reason-${log.id}`}>Reason</label>
                                            <textarea id={`reason-${log.id}`} maxLength={MAX_REASON} autoFocus
                                                      value={reasons[log.id] ?? ''}
                                                      onChange={(e) => setReasons((prev) => ({ ...prev, [log.id]: e.target.value }))} />
                                            <button type="button" disabled={busy || !(reasons[log.id] ?? '').trim()}
                                                    onClick={() => unverify(log)}>
                                                Un-verify
                                            </button>{' '}
                                            <button type="button" data-variant="quiet"
                                                    onClick={() => { setCancelledId(log.id); setUnverifyingId(null) }}>
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <button type="button" disabled={busy} autoFocus={cancelledId === log.id}
                                                onClick={() => { setCancelledId(null); setUnverifyingId(log.id) }}>
                                            Un-verify…
                                        </button>
                                    )
                                )}
                            />
                        </>
                    )}
                </section>
            )}
        </div>
    )
}

/** The open student's requirements next to "Complete placement": informational only. */
function RequirementsSummary({ state }) {
    return (
        <section aria-label="Requirements">
            <h3>Requirements</h3>
            <p>Requirements don&apos;t block completion. Review them before confirming. (Only requirements you created are counted.)</p>
            {!state ? <p className="loading" role="status">Loading…</p>
                : state.error ? <p role="alert">Could not load requirements: {state.error}</p> : (
                    <>
                        <p>{progressText(state.data, false)}</p>
                        {state.data.overdue.length > 0 && (
                            <>
                                <p>Overdue:</p>
                                <ul>
                                    {state.data.overdue.map((o) => (
                                        <li key={o.requirementId}>{o.title}: due {o.dueDate} ({statusLabel(o.status)})</li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </>
                )}
        </section>
    )
}

export default ProgressPage
