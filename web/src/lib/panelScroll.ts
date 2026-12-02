import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Case studies sit in the app shell's work panel, which scrolls on its own
 * while the page stays put, so their ScrollTriggers have to watch the panel
 * rather than the window. When the frame stacks (narrow screens, see
 * app-shell.css) the panel stops scrolling and the window takes over again.
 * Call it before creating the triggers.
 */
export function scrollTriggersFollowPanel(root: HTMLElement) {
  const panel = root.closest<HTMLElement>(".app-shell__panel");
  const scrolls = panel && /(auto|scroll)/.test(getComputedStyle(panel).overflowY);
  ScrollTrigger.defaults({ scroller: scrolls ? panel : window });
}
