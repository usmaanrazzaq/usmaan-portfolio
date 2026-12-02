/**
 * Let a sheet (the phone layout's chat or contact sheet) be pulled down by its
 * header, the way an iOS sheet is. The sheet follows the finger, resisting an
 * upward pull, and the scrim lightens as it goes. Let go past a quarter of the
 * sheet's height, or with a quick downward flick, and it is dismissed;
 * otherwise it springs back. Either way the sheet's own CSS transition finishes
 * the move from wherever the finger left it.
 */
export function trackSheetDrag(
  sheet: HTMLElement,
  handle: HTMLElement,
  scrim: HTMLElement | null,
  dismiss: () => void,
) {
  let drag: { y: number; lastY: number; lastTime: number; velocity: number; height: number } | null = null;
  let offset = 0;

  function clear() {
    sheet.style.removeProperty("transform");
    sheet.style.removeProperty("transition");
    scrim?.style.removeProperty("opacity");
    scrim?.style.removeProperty("transition");
  }

  function start(event: TouchEvent) {
    if (event.touches.length !== 1) return;
    if (event.target instanceof Element && event.target.closest("button, a, input")) return;
    const finger = event.touches[0];
    drag = {
      y: finger.clientY,
      lastY: finger.clientY,
      lastTime: event.timeStamp,
      velocity: 0,
      height: sheet.offsetHeight,
    };
    offset = 0;
  }

  function move(event: TouchEvent) {
    if (!drag) return;
    const finger = event.touches[0];
    const dy = finger.clientY - drag.y;
    // Pulling up past the resting place gives a little, then stops.
    offset = dy >= 0 ? dy : -Math.sqrt(-dy) * 2;

    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = (finger.clientY - drag.lastY) / elapsed;
    drag.lastY = finger.clientY;
    drag.lastTime = event.timeStamp;

    event.preventDefault();
    sheet.style.transition = "none";
    sheet.style.transform = `translateY(${offset}px)`;
    if (scrim) {
      scrim.style.transition = "none";
      scrim.style.opacity = String(Math.max(0, 1 - Math.max(offset, 0) / drag.height));
    }
  }

  function end() {
    if (!drag) return;
    const { velocity, height } = drag;
    drag = null;
    const dismissed = offset > height * 0.25 || (offset > 12 && velocity > 0.5);
    // Hand the sheet back to its CSS transition, which runs from where the
    // finger left it to wherever the state now puts it. `dismiss` has to
    // commit synchronously, so both changes land in the same frame.
    if (dismissed) dismiss();
    clear();
  }

  handle.addEventListener("touchstart", start, { passive: true });
  handle.addEventListener("touchmove", move, { passive: false });
  handle.addEventListener("touchend", end);
  handle.addEventListener("touchcancel", end);
  return () => {
    handle.removeEventListener("touchstart", start);
    handle.removeEventListener("touchmove", move);
    handle.removeEventListener("touchend", end);
    handle.removeEventListener("touchcancel", end);
    clear();
  };
}
