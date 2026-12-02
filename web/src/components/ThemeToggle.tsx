"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, getPreferredTheme, type Theme } from "@/lib/theme";

/** Where the terminal button returns to: the theme the visitor left for it. */
const BEFORE_TERMINAL_KEY = "theme-before-terminal";

/**
 * The document element is the source of truth — the blocking head script sets
 * it before React runs — so the buttons read it rather than holding their own
 * copy. The server can only assume light, which is why the markup carries the
 * light labels until hydration.
 */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-terminal"],
  });
  return () => observer.disconnect();
}

function leaveTerminal(): Theme {
  try {
    const before = localStorage.getItem(BEFORE_TERMINAL_KEY);
    if (before === "light" || before === "dark") return before;
  } catch {
    // Storage blocked: fall back to the dark theme the terminal sits on.
  }
  return "dark";
}

function enterTerminal(from: Theme) {
  try {
    localStorage.setItem(BEFORE_TERMINAL_KEY, from);
  } catch {
    // Best effort; leaving the terminal then lands on dark.
  }
  applyTheme("terminal");
}

const BUTTON =
  "app-shell__toggle flex size-10 shrink-0 items-center justify-center rounded-lg";

/**
 * The sidebar's two appearance buttons, stacked at the foot of the desktop
 * rail and side by side at the foot of the phone menu. The first is night/day: a moon in the
 * light theme, a sun in dark and terminal, and it always lands on the other of
 * light and dark. The second turns the terminal look on, and off again back to
 * the theme it was switched on from.
 */
export default function AppearanceToggles() {
  const theme = useSyncExternalStore<Theme>(subscribe, getPreferredTheme, () => "light");
  const isLight = theme === "light";
  const isTerminal = theme === "terminal";

  return (
    <div className="app-shell__toggles flex w-full items-center justify-evenly gap-3 py-[15px]">
      <button
        type="button"
        className={BUTTON}
        aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
        data-tip={isLight ? "Dark mode" : "Light mode"}
        onClick={() => applyTheme(isLight ? "dark" : "light")}
      >
        {isLight ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M19 16.3463C17.8588 16.9211 16.5694 17.2448 15.2044 17.2448C10.5381 17.2448 6.75521 13.4619 6.75521 8.79556C6.75521 7.43059 7.07889 6.14121 7.65367 5C4.89346 6.3902 3 9.24937 3 12.5508C3 17.2172 6.78285 21 11.4492 21C14.7506 21 17.6098 19.1065 19 16.3463Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeMiterlimit="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M13.9756 4.62217L14 4.5L14.0244 4.62217C14.262 5.80976 15.1902 6.73805 16.3778 6.97557L16.5 7L16.3778 7.02443C15.1902 7.26195 14.262 8.19024 14.0244 9.37783L14 9.5L13.9756 9.37783C13.738 8.19024 12.8098 7.26195 11.6222 7.02443L11.5 7L11.6222 6.97557C12.8098 6.73805 13.738 5.80976 13.9756 4.62217Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeMiterlimit="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeMiterlimit="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="5" />
            <path d="M12 20V21M12 3V4M6.34314 17.6569L5.63603 18.364M18.364 5.63605L17.6569 6.34315M4 12L3 12M21 12L20 12M6.34314 6.34314L5.63603 5.63603M18.364 18.364L17.6569 17.6568" />
          </svg>
        )}
      </button>

      <button
        type="button"
        className={BUTTON}
        aria-label={isTerminal ? "Turn off terminal mode" : "Switch to terminal mode"}
        data-tip={isTerminal ? "Leave terminal" : "Terminal"}
        aria-pressed={isTerminal}
        onClick={() => (isTerminal ? applyTheme(leaveTerminal()) : enterTerminal(theme))}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path
            d="M3 6C3 4.34315 4.34315 3 6 3H18C19.6569 3 21 4.34315 21 6V18C21 19.6569 19.6569 21 18 21H6C4.34315 21 3 19.6569 3 18V6Z"
            strokeMiterlimit="10"
          />
          <path d="M13 16H17" />
          <path d="M7 8L11 12L7 16" />
        </svg>
      </button>
    </div>
  );
}
