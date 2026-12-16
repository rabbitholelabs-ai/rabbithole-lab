// When a screen moves the keyboard by script (to a new heading, or to the part that has just changed), the focus ring
// shows only for a visitor who is moving through the page with Tab. A visitor who clicked, or who has only typed
// into a box, sees no ring. Browsers that do not know the option keep their own rule.
let tabbing = false;
if (typeof addEventListener === "function") { // the build also draws the homepage in Node, where there is no window
  addEventListener("keydown", (e) => { if (e.key === "Tab") tabbing = true; }, true);
  addEventListener("pointerdown", () => { tabbing = false; }, true);
}

/** Moves focus to `el`, scrolling it into view only when asked. */
export function moveFocus(el: HTMLElement | null | undefined, { scroll = false } = {}) {
  el?.focus({ preventScroll: !scroll, focusVisible: tabbing });
}
