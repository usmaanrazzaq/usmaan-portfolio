/** The width below which the app shell is the phone layout (app-shell.css). */
export const PHONE_QUERY = "(max-width: 1023px)";

export function isPhone() {
  return window.matchMedia(PHONE_QUERY).matches;
}
