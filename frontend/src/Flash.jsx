import { takeFocus } from './reveal.js'

/**
 * The result of an action ('status' or 'alert'). It sticks to the top of the screen while
 * the user is further down the list it sits above, so it is never missed. Set takesFocus
 * when the action removed the button that was pressed, so keyboard users aren't lost.
 */
function Flash({ kind, takesFocus = false, children }) {
    return (
        <p role={kind} className="flash" tabIndex={-1} ref={takesFocus ? takeFocus : undefined}>
            {children}
        </p>
    )
}

export default Flash
