"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import {
  CHAT_MIN_WIDTH,
  CHAT_SHARE_KEY,
  CHAT_SHARE_PROPERTY,
  PANEL_MIN_WIDTH,
} from "@/lib/shellLayout";

const DEFAULT_SHARE = 50;
/** How close, in px, a drag has to come to the even split to catch on it. */
const SNAP_DISTANCE = 12;

/** The chat's share of the body's width, in percent, and that width. */
function measure(handle: HTMLElement | null) {
  const body = handle?.parentElement;
  const chat = body?.firstElementChild;
  if (!body || !chat) return null;
  const width = body.getBoundingClientRect().width;
  if (width === 0) return null;
  return { body, width, share: (chat.getBoundingClientRect().width / width) * 100 };
}

function bounds(width: number) {
  const min = (CHAT_MIN_WIDTH / width) * 100;
  const max = 100 - (PANEL_MIN_WIDTH / width) * 100;
  return { min, max: Math.max(min, max) };
}

function label(handle: HTMLElement, share: number, width: number) {
  const { min, max } = bounds(width);
  handle.setAttribute("aria-valuemin", String(Math.round(min)));
  handle.setAttribute("aria-valuemax", String(Math.round(max)));
  handle.setAttribute("aria-valuenow", String(Math.round(share)));
}

function apply(handle: HTMLElement, share: number, width: number, save: boolean) {
  const { min, max } = bounds(width);
  const next = Math.min(Math.max(share, min), max);
  document.documentElement.style.setProperty(CHAT_SHARE_PROPERTY, `${next.toFixed(2)}%`);
  label(handle, next, width);
  if (!save) return;
  try {
    localStorage.setItem(CHAT_SHARE_KEY, next.toFixed(2));
  } catch {
    // Storage can be off (private windows); the split just won't be kept.
  }
}

/**
 * The handle on the divider between the chat and the work panel (desktop
 * only). Drag it, or focus it and use the arrow keys, to give one side more
 * room; double-click or press Enter to split the width evenly again. It sits
 * in `.app-shell__body`, after the chat.
 */
export default function PanelResizer() {
  const ref = useRef<HTMLDivElement>(null);

  function reset() {
    const handle = ref.current;
    const m = measure(handle);
    if (handle && m) apply(handle, DEFAULT_SHARE, m.width, true);
  }

  // Keep the announced range and value true as the window changes size.
  useEffect(() => {
    const handle = ref.current;
    const body = handle?.parentElement;
    if (!handle || !body) return;
    const sync = () => {
      const m = measure(handle);
      if (m) label(handle, m.share, m.width);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const handle = ref.current;
    const m = measure(handle);
    if (!m || !handle) return;
    event.preventDefault();

    const rect = m.body.getBoundingClientRect();
    // Where on the handle it was caught, so the divider doesn't jump to the pointer.
    const grab = event.clientX - (rect.left + (m.share / 100) * rect.width);
    const shell = handle.closest<HTMLElement>(".app-shell");
    handle.setPointerCapture(event.pointerId);
    shell?.setAttribute("data-resizing", "");

    let share = m.share;
    const move = (e: globalThis.PointerEvent) => {
      share = ((e.clientX - grab - rect.left) / rect.width) * 100;
      // Near the even split, the divider catches on it; pull further to let go.
      const snapped = (Math.abs(share - DEFAULT_SHARE) / 100) * rect.width <= SNAP_DISTANCE;
      if (snapped) share = DEFAULT_SHARE;
      handle.toggleAttribute("data-snapped", snapped);
      apply(handle, share, rect.width, false);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("lostpointercapture", end);
      handle.removeAttribute("data-snapped");
      shell?.removeAttribute("data-resizing");
      apply(handle, share, rect.width, true);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", end);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const handle = ref.current;
    const m = measure(handle);
    if (!handle || !m) return;
    const step = event.shiftKey ? 10 : 2;
    const { min, max } = bounds(m.width);
    let share: number;
    switch (event.key) {
      case "ArrowLeft":
        share = m.share - step;
        // A step that would cross the even split stops on it first.
        if (m.share > DEFAULT_SHARE + 0.05 && share < DEFAULT_SHARE) share = DEFAULT_SHARE;
        break;
      case "ArrowRight":
        share = m.share + step;
        if (m.share < DEFAULT_SHARE - 0.05 && share > DEFAULT_SHARE) share = DEFAULT_SHARE;
        break;
      case "Home":
        share = min;
        break;
      case "End":
        share = max;
        break;
      case "Enter":
        share = DEFAULT_SHARE;
        break;
      default:
        return;
    }
    event.preventDefault();
    apply(handle, share, m.width, true);
  }

  return (
    <div
      ref={ref}
      className="app-shell__resizer"
      role="separator"
      aria-orientation="vertical"
      aria-controls="panel"
      aria-label="Resize the chat and work panels"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={reset}
    />
  );
}
