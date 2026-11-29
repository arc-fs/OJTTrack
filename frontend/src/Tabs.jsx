import { useState } from 'react'

/**
 * A simple tab bar. Every panel stays MOUNTED; inactive ones are only hidden.
 * React keeps a component's state only while it is rendered, so this is what keeps
 * unsaved work (a half-typed log, coordinator feedback) when the user switches tabs.
 *
 * tabs: [{ id, label, render: (active, goTo, request) => JSX }]. `active` lets a page refresh
 * its lists when it becomes visible, without touching its form/draft state; goTo(id) lets
 * a page (e.g. a dashboard) switch tabs. Drafts in other tabs survive, since all stay mounted.
 * goTo(id, target) also asks that tab to open something: it receives request = { target },
 * a new object each time, so asking for the same thing twice still counts.
 */
function Tabs({ tabs }) {
    const [activeId, setActiveId] = useState(tabs[0].id)
    const [request, setRequest] = useState(null)   // { tabId, target } from the latest goTo with a target

    function goTo(id, target) {
        setActiveId(id)
        if (target !== undefined) setRequest({ tabId: id, target })
    }

    return (
        // .tabs and .page place the nav and panels in the app shell (styles/layout.css).
        <div className="tabs">
            <nav aria-label="Sections">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        aria-pressed={tab.id === activeId}
                        onClick={() => setActiveId(tab.id)}
                    >
                        {tab.label}
                    </button>
                ))}
            </nav>
            {tabs.map((tab) => (
                <section key={tab.id} className="page" hidden={tab.id !== activeId}>
                    {tab.render(tab.id === activeId, goTo, request?.tabId === tab.id ? request : null)}
                </section>
            ))}
        </div>
    )
}

export default Tabs
