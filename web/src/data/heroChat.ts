/**
 * The script for the homepage hero's chat thread, in the order it is sent.
 *
 * `id` keys a visitor's tapback on that bubble, so ids must be unique. A run of
 * messages with an `href` is sent as one row of icon links (see HomeChat's
 * ConnectLinks), so each needs an `icon`; `text` is its accessible name.
 */

import type { Project } from "./projects";

type ProjectSlug = Project["slug"];

export type ChatIcon = "linkedin" | "instagram" | "github" | "x" | "resume" | "arena";

export type ChatMessage = {
  id: string;
  text: string;
  href?: string;
  icon?: ChatIcon;
  /** A reply's link to one of the projects, drawn as its link card. */
  project?: ProjectSlug;
};

export const HERO_CHAT: ChatMessage[] = [
  { id: "intro", text: "Hi! I'm Usmaan" },
  {
    id: "bio",
    text: "I'm a product designer based in New York, NY. I own the process end-to-end, research, design, and shipped code, as the sole designer working directly with engineers and founders, across consumer products, non-profits, and e-commerce.",
  },
  { id: "connect", text: "Connect with me:" },
  {
    id: "linkedin",
    text: "LinkedIn",
    href: "https://www.linkedin.com/in/usmaan-razzaq-9886511b1/",
    icon: "linkedin",
  },
  {
    id: "instagram",
    text: "Instagram",
    href: "https://www.instagram.com/usmaanrzqdesign",
    icon: "instagram",
  },
  { id: "github", text: "GitHub", href: "https://github.com/usmaanrazzaq", icon: "github" },
  { id: "x", text: "X (Twitter)", href: "https://x.com/usmaanrzq", icon: "x" },
  {
    id: "resume",
    text: "Resume",
    href: "/Usmaan-Razzaq-Resume.pdf?v=20260823-2000",
    icon: "resume",
  },
  { id: "arena", text: "Are.na", href: "https://www.are.na/usmaan-r/channels", icon: "arena" },
];

/**
 * The hero's connect links (LinkedIn through Are.na), in the order they are
 * sent. On desktop they live in the sidebar's rail instead of the thread.
 */
export const CONNECT_LINKS = HERO_CHAT.filter(
  (message): message is ChatMessage & { href: string; icon: ChatIcon } =>
    Boolean(message.href && message.icon),
);

/**
 * The desktop script: the sidebar already carries the connect links, so the
 * thread skips "Connect with me:" and the row of icons after it.
 */
export const HERO_CHAT_DESKTOP = HERO_CHAT.filter(
  (message) => message.id !== "connect" && !message.href,
);

/** One of the hero's own link bubbles (LinkedIn, Resume, ...), by its id. */
export function heroLink(id: string): { text: string; href: string; icon?: ChatIcon } {
  const message = HERO_CHAT.find((candidate) => candidate.id === id);
  if (!message?.href) throw new Error(`heroChat has no link bubble "${id}"`);
  return { text: message.text, href: message.href, icon: message.icon };
}

/**
 * What a reply can do once it has landed (see src/data/chatKnowledge.ts).
 * `scroll` stays on the page and moves to the element with that id; `open`
 * goes to that page (in the shell's panel, or a new tab for References);
 * `contact` opens the contact form.
 */
export type ChatCommand = { scroll: string } | { open: string } | { contact: true };

/**
 * The composer's placeholder, typed out one phrase at a time. Only the part
 * after the opening a phrase shares with the next one is rewritten, so here
 * just the last word changes.
 */
export const CHAT_PLACEHOLDERS = [
  "Ask me about my work",
  "Ask me about my process",
  "Ask me about my background",
];
