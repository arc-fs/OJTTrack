// Keeps the result of a click where the user can see it. Both functions are meant to be
// used as a ref, e.g. ref={reveal}: React calls them once, when the element appears.
// An element that can't take focus by itself (a heading, a message) needs tabIndex={-1}.

/** For a form or panel that just opened: scroll to it and move keyboard focus there. */
export function reveal(element) {
    if (!element) return
    element.focus({ preventScroll: true })
    element.scrollIntoView({ block: 'start' })
}

/** For a message that replaces the control the user was on: take focus without scrolling. */
export function takeFocus(element) {
    element?.focus({ preventScroll: true })
}
