import { formatMinutes, toHHmm } from './format.js'
import StatusBadge from './StatusBadge.jsx'

/**
 * A table of time logs (TimeLogResponse[]). renderActions(log) returns the buttons for
 * a row, so students and coordinators reuse the same table with different actions.
 * Where there isn't room for the columns, each log becomes its own card
 * (styles/components.css); the .cell-label spans are shown only then.
 */
function TimeLogTable({ logs, renderActions }) {
    if (logs.length === 0) return <p className="empty">No logs yet.</p>

    return (
        <div className="log-table">
            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Worked</th>
                        <th>Status</th>
                        <th>Accomplishments</th>
                        {renderActions && <th>Actions</th>}
                    </tr>
                </thead>
                <tbody>
                    {logs.map((log) => (
                        <tr key={log.id}>
                            <td className="nowrap">{log.logDate}</td>
                            <td>
                                <span className="cell-label">Time</span>
                                <span className="nowrap">
                                    {toHHmm(log.timeIn)}–{toHHmm(log.timeOut)}
                                    {log.endsNextDay && ' (+1 day)'}
                                </span>
                                {log.breakMinutes > 0 && (
                                    <><br /><span className="nowrap">break {log.breakMinutes} min</span></>
                                )}
                            </td>
                            <td>
                                <span className="cell-label">Worked</span>
                                {formatMinutes(log.workedMinutes)}
                            </td>
                            <td>
                                <StatusBadge kind="log" status={log.status} />
                                {log.status === 'VERIFIED' && log.verifiedByName && (
                                    <> by {log.verifiedByName} on {new Date(log.verifiedAt).toLocaleDateString()}</>
                                )}
                                {log.status === 'RETURNED' && log.feedback && (
                                    <p role="note"><strong>Coordinator feedback:</strong> {log.feedback}</p>
                                )}
                            </td>
                            <td className="log-accomplishments">
                                <span className="cell-label">Accomplishments</span>
                                {log.accomplishments}
                            </td>
                            {renderActions && <td className="log-actions">{renderActions(log)}</td>}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

export default TimeLogTable
