/**
 * Window events the app shell and its chat use to reach each other without
 * threading callbacks through the layout.
 */

/** Opens the contact form: the panel on desktop, a sheet on phones. */
export const CONTACT_OPEN_EVENT = "contact:open";

/** The chat's introduction has finished landing (the phone sheet can close). */
export const CHAT_INTRO_DONE_EVENT = "chat:intro-done";

/** The phone chat sheet has opened (the intro can start typing). */
export const CHAT_SHEET_OPEN_EVENT = "chat:sheet-open";

/** Reveal and unlock the page before a chat command scrolls to its content. */
export const CHAT_REVEAL_PAGE_EVENT = "chat:reveal-page";
