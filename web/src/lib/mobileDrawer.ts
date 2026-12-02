/**
 * Let a one-finger horizontal gesture take over the drawer's CSS transition.
 * Vertical gestures stay with the browser, including scrolling a long menu.
 */
export function trackDrawer(
  shell: HTMLElement,
  side: HTMLElement,
  topbar: HTMLElement,
  open: boolean,
  settle: (open: boolean) => void,
) {
  let touch: { x: number; y: number; start: number; width: number; lastTime: number; lastX: number } | null = null;
  let dragging = false;
  let offset = 0;
  let velocity = 0;

  function reset() {
    shell.removeEventListener("touchmove", move);
    touch = null;
    dragging = false;
    shell.removeAttribute("data-drawer-dragging");
    shell.style.removeProperty("--drawer-offset");
    shell.style.removeProperty("--drawer-shade-opacity");
    shell.style.removeProperty("--drawer-content-opacity");
  }

  function start(event: TouchEvent) {
    if (event.touches.length !== 1) return reset();
    const finger = event.touches[0];
    if (!open && document.documentElement.clientWidth - finger.clientX > 32) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, [data-rp-embed], [role="dialog"]')) return;
    touch = {
      x: finger.clientX, y: finger.clientY, lastTime: event.timeStamp, lastX: finger.clientX,
      start: -topbar.getBoundingClientRect().left, width: side.offsetWidth,
    };
    velocity = 0;
    shell.addEventListener("touchmove", move, { passive: false });
  }

  function move(event: TouchEvent) {
    if (!touch) return;
    const finger = event.touches[0];
    const openingDistance = touch.x - finger.clientX;
    const dy = finger.clientY - touch.y;
    if (!dragging) {
      if (Math.max(Math.abs(openingDistance), Math.abs(dy)) < 7) return;
      if (Math.abs(openingDistance) <= Math.abs(dy) || (open ? openingDistance > 0 : openingDistance < 0)) return reset();
      dragging = true;
      shell.setAttribute("data-drawer-dragging", "");
    }
    if (!event.cancelable) return reset();
    event.preventDefault();
    const elapsed = event.timeStamp - touch.lastTime;
    if (elapsed > 0) velocity = (touch.lastX - finger.clientX) / elapsed;
    touch.lastX = finger.clientX;
    touch.lastTime = event.timeStamp;
    offset = Math.max(0, Math.min(touch.width, touch.start + openingDistance));
    shell.style.setProperty("--drawer-offset", offset + "px");
    shell.style.setProperty("--drawer-shade-opacity", String(0.55 * offset / touch.width));
    shell.style.setProperty("--drawer-content-opacity", String(0.35 + 0.65 * offset / touch.width));
  }

  function end(event: TouchEvent) {
    if (dragging && touch) {
      if (event.cancelable) event.preventDefault(); // A swipe starting on a link is not a tap.
      const distance = offset - touch.start;
      const flick = event.timeStamp - touch.lastTime < 100 && Math.abs(velocity) > 0.45 && Math.abs(distance) > 18;
      settle(flick ? velocity > 0 : offset > touch.width / 2);
    }
    reset();
  }

  shell.addEventListener("touchstart", start, { passive: true });
  shell.addEventListener("touchend", end, { passive: false });
  shell.addEventListener("touchcancel", reset);
  return () => {
    shell.removeEventListener("touchstart", start);
    shell.removeEventListener("touchend", end);
    shell.removeEventListener("touchcancel", reset);
    reset();
  };
}
