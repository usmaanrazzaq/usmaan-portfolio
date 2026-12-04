/** The width below which the app shell is the phone layout (app-shell.css). */
export const PHONE_QUERY = "(max-width: 1023px)";

export function isPhone() {
  return window.matchMedia(PHONE_QUERY).matches;
}

/*
 * The desktop split between the chat and the work panel. The chat's share of
 * the width is the `--chat-share` property on <html>, a percentage; the
 * visitor sets it by dragging the divider (PanelResizer) and it is kept in
 * localStorage. app-shell.css holds each side to the same minimum widths as
 * these, so a narrower window never squeezes either below them.
 */
export const CHAT_SHARE_KEY = "chat-share";
export const CHAT_SHARE_PROPERTY = "--chat-share";
export const CHAT_MIN_WIDTH = 360;
export const PANEL_MIN_WIDTH = 480;

/**
 * Restores the visitor's split before first paint, from the document head.
 * Plain ES5, like THEME_INIT_SCRIPT, so it can be inlined as is.
 */
export const SPLIT_INIT_SCRIPT = `(function () {
  try {
    var share = parseFloat(localStorage.getItem('${CHAT_SHARE_KEY}'));
    if (share > 0 && share < 100) {
      document.documentElement.style.setProperty('${CHAT_SHARE_PROPERTY}', share + '%');
    }
  } catch (e) {}
})();`;
