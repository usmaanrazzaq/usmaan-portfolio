"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReplyBubble } from "@/data/chatKnowledge";
import { aboutAnswer } from "@/lib/aboutChat";
import { asksCaseDetail, caseStudyAnswer, type CaseStudyAnswer } from "@/lib/caseStudyChat";
import { projectArticle, readPage } from "@/lib/pageSource";
import {
  loadReplies,
  prefetchPreferred,
  type LocaleCode,
  type LocaleReplies,
} from "@/data/chatLocales";
import {
  CHAT_PLACEHOLDERS,
  HERO_CHAT,
  HERO_CHAT_DESKTOP,
  type ChatCommand,
  type ChatIcon,
  type ChatMessage,
} from "@/data/heroChat";
import {
  INITIAL_CONTEXT,
  detectLanguage,
  replyLanguage,
  respond,
  words,
  type ChatContext,
} from "@/lib/chatMatcher";
import { projects, type Project } from "@/data/projects";
import { REACTIONS, type Reaction, type Reactions } from "@/lib/chatReactions";
import {
  CHAT_INTRO_DONE_EVENT,
  CHAT_REVEAL_PAGE_EVENT,
  CHAT_SHEET_OPEN_EVENT,
  CONTACT_OPEN_EVENT,
} from "@/lib/shellEvents";
import { isPhone } from "@/lib/shellLayout";

/**
 * A scripted bubble, a visitor's own (`from: "me"`), or a reply to one.
 * `lang` is set on anything not in English, so a screen reader switches voice
 * and Urdu runs right to left.
 */
type Bubble = ChatMessage & { from?: "me"; lang?: LocaleCode };

/**
 * The project a case study's chat is about. The composer carries it as a tab
 * ("Shifts Management", or "/Shifts-Management" in the terminal theme) with
 * its own placeholder, and a question that matches nothing on its own is
 * asked again about this project. Closing the tab drops it.
 */
export type ChatTopic = {
  /** The project the case study is about. */
  slug: Project["slug"];
  /** The tab's label, and the project's name the matcher knows. */
  label: string;
  /** The composer's placeholder while the tab is on. */
  placeholder: string;
};

/** The beat before the first typing dots, so the header lands first. */
const START_DELAY_MS = 500;
/** The breath between one bubble landing and the next being "typed". */
const PAUSE_MS = 120;
/** The same breath inside a reply: answers come back brisker than the intro. */
const REPLY_PAUSE_MS = 70;
/** The beat after a reply's last bubble lands before its command runs. */
const COMMAND_DELAY_MS = 400;
/** The beat between the visitor sending and the typing indicator appearing. */
const READ_DELAY_MS = 120;
const LONG_PRESS_MS = 450;
/** Enough of a visitor's side of the thread to scroll back through. */
const MAX_EXTRA = 30;

/** Longer messages take longer to "type"; a link takes a short beat. */
function typingMs(message: ChatMessage) {
  return message.href ? 320 : Math.min(1300, 520 + message.text.length * 6);
}

/** A reply's bubbles are "typed" faster than the intro, so answers feel quick. */
function replyTypingMs(message: ChatMessage) {
  return message.href ? 200 : Math.min(750, 260 + message.text.length * 2.5);
}

/** Portfolio intents that can also be questions about the open project. */
const CASE_TOPICS = new Set([
  "work", "who", "background", "research", "tools", "team", "process", "hardest", "code",
  "inspiration", "mobile", "philosophy", "site", "test", "clients",
]);

/** The topics the About page answers better than a scripted line. */
const ABOUT_INTENTS = new Set(["who", "background", "inspiration", "philosophy"]);

const CASE_SECTION_BY_INTENT: Record<string, string> = {
  tools: "tools", team: "collaborators", research: "research", process: "process", hardest: "challenge",
};

/** How a reply bubble is read out in the status line. */
function spoken(bubble: ReplyBubble, locale: LocaleReplies | null) {
  if (typeof bubble === "string") return bubble;
  return locale ? locale.ui.link(bubble.text) : `Link: ${bubble.text}.`;
}

const REACTION_LABELS: Record<Reaction, string> = {
  heart: "Heart",
  up: "Thumbs up",
  down: "Thumbs down",
  haha: "Ha ha",
  emphasis: "Emphasis",
  question: "Question",
};

/** A row of the thread: one bubble, or a run of the script's links as icons. */
type ThreadItem =
  { kind: "bubble"; bubble: Bubble } | { kind: "links"; id: string; links: ChatMessage[] };

/**
 * Folds each run of the script's link messages into one row of icon links.
 * The row is keyed by its first link, so it stays mounted as the rest arrive.
 */
function threadItems(scripted: ChatMessage[]): ThreadItem[] {
  const items: ThreadItem[] = [];
  for (const message of scripted) {
    const last = items[items.length - 1];
    if (!message.href) items.push({ kind: "bubble", bubble: message });
    else if (last?.kind === "links") last.links.push(message);
    else
      items.push({
        kind: "links",
        id: `links-${message.id}`,
        links: [message],
      });
  }
  return items;
}

const BUBBLE_BASE =
  "home-chat__bubble flex items-center gap-[5px] rounded-[18px] px-3 py-2 text-sm leading-[18px] font-normal [overflow-wrap:anywhere]";
const BUBBLE_RECEIVED = `${BUBBLE_BASE} border-[0.5px] border-bubble-edge bg-bubble text-ink`;
const BUBBLE_SENT = `${BUBBLE_BASE} bg-bubble-out text-bubble-out-ink`;

const PROJECT_BY_SLUG = new Map(projects.map((project) => [project.slug, project]));

/**
 * The homepage hero, ported from the "Hero v3" Paper frame: a message thread
 * from Usmaan. The scripted bubbles are sent one at a time behind typing dots,
 * every bubble takes an iMessage-style tapback, and the composer answers back:
 * src/lib/chatMatcher.ts picks a scripted reply from src/data/chatKnowledge.ts,
 * sent here bubble by bubble behind the same typing dots. A reply can carry a
 * command, run once it has landed: "portfolio" scrolls to the work stack,
 * "about" and "explorations" open those pages in the shell's panel,
 * "references" opens in a new tab, and "contact" opens the contact form (the
 * panel on desktop, a sheet on phones).
 * The shell starts a fresh thread when the conversation context changes.
 *
 * The server renders the finished thread, hidden, and the sequence replays it
 * once this mounts. Without JS (the <noscript> rule), with reduced motion (the
 * media query in paper-home.css), or when the script arrives after the CSS
 * fallback has already shown it, the finished thread simply stays.
 */
export default function HomeChat({ topic, showIntro }: { topic?: ChatTopic; showIntro: boolean }) {
  const [booted, setBooted] = useState(!showIntro);
  // The intro's script. Phones send the whole of it; desktop leaves out the
  // connect links, which sit in the sidebar there. Settled once, as it starts.
  const [script, setScript] = useState(HERO_CHAT);
  const [count, setCount] = useState(0);
  const [typing, setTyping] = useState(false);
  const [extra, setExtra] = useState<Bubble[]>([]);
  const [draft, setDraft] = useState("");
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  // The tab the visitor closed. A new page brings a new topic, so its tab shows.
  const [dismissed, setDismissed] = useState<ChatTopic>();
  const router = useRouter();
  // What a screen reader is told about the visitor's own turns. The scripted
  // thread is never announced: it is there to be read, not narrated at them.
  const [status, setStatus] = useState("");
  const [statusLang, setStatusLang] = useState<LocaleCode>("en");

  const [reactions, setReactions] = useState<Reactions>({});
  const activeTopic = topic && topic !== dismissed ? topic : undefined;

  const timers = useRef(new Set<number>());
  const nextId = useRef(0);
  const scrollRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const caseFollowUp = useRef<{ slug: string; more: string[] } | null>(null);
  const lastTop = useRef<number | null>(null);
  // What the conversation has offered and repeated so far. Only replies read
  // it, so it never needs a render.
  const conversation = useRef<ChatContext>(INITIAL_CONTEXT);
  // Bumped by every send, so a reply whose language is still downloading
  // knows it has been overtaken by a newer message.
  const turn = useRef(0);

  function later(run: () => void, ms: number) {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      run();
    }, ms);
    timers.current.add(id);
  }

  function clearTimers() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.clear();
  }

  useEffect(() => () => {
    clearTimers();
    turn.current++;
  }, []);

  useEffect(() => {
    if (!showIntro) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chat = isPhone() ? HERO_CHAT : HERO_CHAT_DESKTOP;

    function send(index: number) {
      setTyping(true);
      later(() => land(index), typingMs(chat[index]));
    }

    // A run of links lands at once, squared up like a deck of cards, and
    // fans out from there (paper-home.css), so it is typed only once.
    function land(index: number) {
      let end = index + 1;
      if (chat[index].href) {
        while (end < chat.length && chat[end].href) end++;
      }
      setCount(end);
      if (end === chat.length) {
        setTyping(false);
        window.dispatchEvent(new Event(CHAT_INTRO_DONE_EVENT));
      } else later(() => send(end), PAUSE_MS);
    }

    // The sequence only plays when this has the thread from the start. If it
    // is already on screen (the CSS fallback gave up waiting for a slow
    // script, or reduced motion never hid it), blanking it to type it out
    // again would be a step backwards, so settle on the finished thread.
    const list = listRef.current;
    const shown = !list || getComputedStyle(list).visibility === "visible";
    const settle = reduce || shown;

    // On a phone the thread sits in a sheet that comes up a few seconds in
    // (AppShell), so the typing waits until it is there to be watched.
    function start() {
      later(() => send(0), START_DELAY_MS);
    }
    function onSheetOpen() {
      window.removeEventListener(CHAT_SHEET_OPEN_EVENT, onSheetOpen);
      start();
    }

    later(() => {
      setScript(chat);
      setBooted(true);
      setCount(settle ? chat.length : 0);
      if (settle) window.dispatchEvent(new Event(CHAT_INTRO_DONE_EVENT));
      else if (isPhone() && !document.querySelector(".app-shell.is-chat-open")) {
        window.addEventListener(CHAT_SHEET_OPEN_EVENT, onSheetOpen);
      } else start();
    }, 0);

    return () => window.removeEventListener(CHAT_SHEET_OPEN_EVENT, onSheetOpen);
  }, [showIntro]);

  // Each arrival grows the thread, which moves everything already in it. Play
  // that move instead of letting it jump: start the list where it was and ease
  // it to where it now is. offsetTop ignores the transform, so a bubble landing
  // mid-animation still measures the real layout.
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const list = listRef.current;
    if (!scroll || !list) return;

    scroll.scrollTop = scroll.scrollHeight;
    const top = list.offsetTop - scroll.scrollTop;
    const from = lastTop.current;
    lastTop.current = top;

    if (!booted || from === null || from === top || typeof list.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    list.animate([{ transform: `translateY(${from - top}px)` }, { transform: "none" }], {
      duration: 360,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    });
  }, [booted, count, typing, extra.length]);

  function addExtra(bubble: Bubble) {
    setExtra((previous) => [...previous, bubble].slice(-MAX_EXTRA));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage(draft.trim());
  }

  /**
   * The newest message is the one that counts: whatever the last one left
   * pending (the rest of its reply, its scroll, its navigation, a language
   * still downloading) is dropped, so two quick sends cannot both run or leave
   * the typing dots behind. Writing in before the script has finished skips to
   * the end of it.
   */
  function interrupt() {
    clearTimers();
    turn.current++;
    setTyping(false);
    setStatus("");

    if (showIntro && (!booted || count < script.length)) {
      setBooted(true);
      setCount(script.length);
    }
  }

  function sendMessage(text: string) {
    if (!text) return;

    interrupt();
    const current = turn.current;

    setDraft("");
    setOpenFor(null);
    const written = detectLanguage(text);
    addExtra({
      id: `visitor-${nextId.current++}`,
      text,
      from: "me",
      lang: written && written !== "en" ? written : undefined,
    });

    // The reply's language may still need downloading. That runs alongside
    // the beat the chat takes to "read" the message, and the reply starts once
    // both are done, so a quick download costs nothing.
    let locale: LocaleReplies | null | undefined;
    let read = false;
    const ready = () => {
      if (read && locale !== undefined) void answer(text, locale);
    };
    later(() => {
      read = true;
      ready();
    }, READ_DELAY_MS);
    void loadReplies(replyLanguage(text, conversation.current)).then((loaded) => {
      if (current !== turn.current) return;
      locale = loaded;
      ready();
    });
  }

  async function answer(text: string, locale: LocaleReplies | null) {
    const current = turn.current;
    const previous = conversation.current;
    const context = topic && previous.offer === `project-${topic.slug}-open`
      ? { ...previous, offer: null }
      : previous;
    let reply = respond(text, context, locale);
    const remaining = caseFollowUp.current;
    caseFollowUp.current = null;

    const asked = words(text).join(" ");
    const named = projects.filter(project =>
      [project.slug, project.title, project.shortName].some(name =>
        name && ` ${asked} `.includes(` ${words(name).join(" ")} `),
      ),
    );
    const followUp = /^(?:tell me more|go on|continue|what else|more details|more)$/.test(asked);

    // The work a question is about: the one it names, or else the case study
    // open in the panel. Naming two leaves it to the scripted replies.
    const here = activeTopic ? projects.find(project => project.slug === activeTopic.slug) : undefined;
    const continuedWork = followUp && remaining?.more.length
      ? projects.find(project => project.slug === remaining.slug)
      : undefined;
    const work = named.length === 1 ? named[0] : named.length === 0 ? continuedWork ?? here : undefined;
    const elsewhere = work !== undefined && work !== here;
    const navigation = /^(?:(?:show|open|view|see|go to) (?:me )?(?:the |your )?)?(?:portfolio|work|projects|case studies)$/.test(asked);
    const topical = !reply.intent || CASE_TOPICS.has(reply.intent) || reply.intent.startsWith("project-");
    // On its own page, anything topical is asked of the work. Elsewhere only
    // a question after a detail is ("What tools did you use on Rented?"); "Tell
    // me about Rented" keeps its scripted reply and link card.
    const asksWork = work && !navigation && (elsewhere ? asksCaseDetail(text) : topical);

    let excerpts: CaseStudyAnswer = { bubbles: [], more: [] };
    if (followUp && remaining?.more.length) {
      excerpts = { bubbles: remaining.more.slice(0, 1), more: remaining.more.slice(1) };
    } else if (work && asksWork) {
      // Another page's copy has to be fetched first: show the dots meanwhile.
      if (elsewhere) setTyping(true);
      const article = await projectArticle(work);
      if (current !== turn.current) return;
      if (article) {
        const name = work.shortName ?? work.title;
        excerpts = caseStudyAnswer(article, text, name, elsewhere ? name : undefined);
        // The existing matcher recognizes these topics in the other chat
        // languages too. The source passage itself is published in English.
        if (!excerpts.bubbles.length && reply.intent && CASE_SECTION_BY_INTENT[reply.intent]) {
          excerpts = caseStudyAnswer(article, CASE_SECTION_BY_INTENT[reply.intent], name, elsewhere ? name : undefined);
        }
      }
    }

    if (work && excerpts.bubbles.length) {
      caseFollowUp.current = { slug: work.slug, more: excerpts.more };
      // Away from the work's page, end on its link card, as the scripted
      // project replies do.
      const href = work.caseHref ?? work.siteHref;
      const card: ReplyBubble[] = elsewhere && href ? [{ text: work.title, href, project: work.slug }] : [];
      reply = {
        intent: `case-${work.slug}`,
        bubbles: [...excerpts.bubbles, ...card],
        lang: "en",
        context: { ...context, lang: reply.context.lang, offer: null, misses: 0 },
      };
    } else if (reply.intent && ABOUT_INTENTS.has(reply.intent) && reply.lang === "en" && !named.length) {
      // Questions about Usmaan himself are answered from the About page.
      setTyping(true);
      const about = await readPage("/about/", ".paper-about__content");
      if (current !== turn.current) return;
      const bubbles = about ? aboutAnswer(about, text, reply.intent) : [];
      if (bubbles.length) {
        reply = { ...reply, bubbles, action: undefined, context: { ...reply.context, offer: null } };
      }
    } else if (activeTopic && !elsewhere) {
      const asksAboutStudy = /\b(?:this project|this work|this case study|project budget|what was the budget)\b/.test(asked);
      if (reply.lang !== "en" && !reply.intent) {
        reply = respond(`${text} ${activeTopic.label}`, context, locale);
      } else if (!reply.intent || (asksAboutStudy && (reply.intent === "rates" || reply.intent === "work"))) {
        reply.bubbles = [`I don't have that detail in the ${activeTopic.label} case study. You can ask about my role, the tools, or the outcome.`];
        reply.action = undefined;
        reply.context = { ...reply.context, offer: null };
      }
    }
    if (topic) {
      const here = topic.slug;
      reply = {
        ...reply,
        bubbles: reply.bubbles.filter(
          (bubble) => typeof bubble === "string" || bubble.project !== here,
        ),
        context: reply.context.offer === `project-${here}-open`
          ? { ...reply.context, offer: null }
          : reply.context,
      };
    }
    conversation.current = reply.context;
    const lang = reply.lang === "en" ? undefined : reply.lang;

    // Drop the keyboard on touch before a scroll or the contact form, so the
    // scroll is not fought by it and the modal does not open under it.
    if (reply.action && !("open" in reply.action)) inputRef.current?.blur();

    // A link bubble's text is a name (LinkedIn, Resume), so it keeps no language.
    const messages: Bubble[] = reply.bubbles.map((bubble) =>
      typeof bubble === "string"
        ? { text: bubble, id: `reply-${nextId.current++}`, lang }
        : { ...bubble, id: `reply-${nextId.current++}` },
    );

    function deliver(index: number) {
      setTyping(true);
      later(() => {
        addExtra(messages[index]);
        if (index + 1 < messages.length) {
          later(() => deliver(index + 1), REPLY_PAUSE_MS);
          return;
        }
        setTyping(false);
        setStatusLang(reply.lang);
        setStatus(`Usmaan: ${reply.bubbles.map((bubble) => spoken(bubble, locale)).join(" ")}`);
        const action = reply.action;
        if (action) later(() => run(action), COMMAND_DELAY_MS);
      }, replyTypingMs(messages[index]));
    }

    if (messages.length > 0) deliver(0);
  }

  function run(command: ChatCommand) {
    if ("scroll" in command) {
      // On the homepage the target is in the work panel, which scrolls to it.
      // Anywhere else it is not on the page, so go to the homepage for it.
      const target = document.getElementById(command.scroll);
      if (!target) {
        run({ open: "/" });
        return;
      }
      window.dispatchEvent(new Event(CHAT_REVEAL_PAGE_EVENT));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      return;
    }

    if ("contact" in command) {
      window.dispatchEvent(new Event(CONTACT_OPEN_EVENT));
      return;
    }

    // References opens in a tab of its own, outside the shell. A tab opened
    // this long after the click can be blocked; the reply then hands over a
    // link to it instead.
    if (command.open.startsWith("/references")) {
      const tab = window.open(command.open, "_blank");
      if (tab) tab.opener = null;
      else addExtra({ id: `reply-${nextId.current++}`, text: "References", href: command.open });
      return;
    }

    // Other pages open in the shell's panel.
    router.push(command.open);
  }

  function react(id: string, reaction: Reaction) {
    setReactions((current) => {
      const next: Record<string, Reaction> = { ...current };
      if (current[id] === reaction) delete next[id];
      else next[id] = reaction;
      return next;
    });
    setOpenFor(null);
  }

  const scripted = showIntro ? script.slice(0, booted ? count : undefined) : [];
  const items: ThreadItem[] = [
    ...threadItems(scripted),
    ...extra.map((bubble) => ({ kind: "bubble" as const, bubble })),
  ];

  return (
    <div className="home-chat">
      <div className="home-chat__datebar flex h-[100px] shrink-0 items-center py-[25px]">
        <DateStamp />
      </div>

      <div className="home-chat__thread">
        {/* A labelled section, not a live log: a log would read all nine
          scripted bubbles out as they land. The status line below speaks for
          the visitor's own turns instead. */}
        <section
          ref={scrollRef}
          className={`home-chat__scroll${extra.length > 0 ? " is-scrollable" : ""}`}
          aria-label="Messages from Usmaan"
        >
          <ol ref={listRef} className={`home-chat__list${booted ? "" : " is-booting"}`}>
            {items.map((item) =>
              item.kind === "links" ? (
                <ConnectLinks key={item.id} links={item.links} />
              ) : (
                <ChatBubble
                  key={item.bubble.id}
                  bubble={item.bubble}
                  reaction={reactions[item.bubble.id]}
                  open={openFor === item.bubble.id}
                  onOpen={() => setOpenFor(item.bubble.id)}
                  onClose={() => setOpenFor(null)}
                  onReact={(reaction) => react(item.bubble.id, reaction)}
                />
              ),
            )}

            {typing && (
              <li className="home-chat__row" aria-hidden="true">
                <TypingIndicator />
              </li>
            )}
          </ol>
        </section>

        <p className="sr-only" role="status" aria-live="polite" lang={statusLang}>
          {status}
        </p>

        <noscript>
          <style>{".home-chat__list.is-booting{visibility:visible;animation:none}"}</style>
        </noscript>
      </div>

      <div className="home-chat__bar home-enter flex shrink-0 justify-center py-[25px] [--enter-delay:260ms]">
        <form
          className="home-chat__composer home-chat__glass flex h-[50px] w-[min(600px,calc(100%-30px))] min-w-0 items-center justify-between gap-2 rounded-pill px-3"
          onSubmit={handleSubmit}
        >
          <PromptChevron />

          {activeTopic && (
            <button
              type="button"
              className="home-chat__topic"
              aria-label={`Stop asking about ${activeTopic.label}`}
              onClick={() => {
                setDismissed(topic);
                inputRef.current?.focus();
              }}
            >
              <svg
                className="home-chat__topic-close"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6L6 18M6 6L18 18" />
              </svg>
              <span className="home-chat__topic-label">{activeTopic.label}</span>
              <span className="home-chat__topic-command" aria-hidden="true">
                /{activeTopic.label.replace(/\s+/g, "-")}
              </span>
            </button>
          )}

          <span className="relative flex min-w-0 flex-1">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onFocus={() => {
                setFocused(true);
                prefetchPreferred();
              }}
              onBlur={() => setFocused(false)}
              aria-label={
                activeTopic
                  ? `Message Usmaan about ${activeTopic.label}.`
                  : "Message Usmaan. Ask a question, or type portfolio, about, explorations, references, or contact."
              }
              dir="auto"
              autoComplete="off"
              autoCapitalize="off"
              enterKeyHint="send"
              maxLength={140}
              className="text-ink min-w-0 flex-1 bg-transparent text-sm leading-[18px] font-normal outline-none"
            />
            {!draft && (
              <span className="home-chat__placeholder-wide contents">
                {activeTopic ? (
                  <StaticPlaceholder text={activeTopic.placeholder} />
                ) : (
                  <TypedPlaceholder focused={focused} />
                )}
              </span>
            )}
            {!draft && (
              <span className="home-chat__placeholder-narrow contents">
                <StaticPlaceholder text={activeTopic && extra.length === 0 ? activeTopic.placeholder : "You can ask about my work"} />
              </span>
            )}
          </span>
          <button
            type="submit"
            aria-label="Send"
            className="home-chat__send bg-bubble-sent text-send-icon flex size-7.5 shrink-0 items-center justify-center rounded-pill"
          >
            <ReturnKeyIcon />
          </button>
        </form>
      </div>
    </div>
  );
}

const TYPING_TEXT = "Usmaan's typing";
const TYPING_LETTER_MS = 45;
const TYPING_DOT_MS = 380;

/**
 * "Usmaan's typing..." under the thread while a reply is on its way, from the
 * "Chat typing" frame. It types itself out a letter at a time, then its three
 * dots fill and empty on a loop until the reply lands. It stays mounted
 * across the bubbles of one reply, so it only types out once per reply. With
 * reduced motion it simply reads in full.
 */
function TypingIndicator() {
  const [shown, setShown] = useState(0);
  const [dots, setDots] = useState(0);
  // Only ever mounted in the browser: it shows once a reply is under way.
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (reduced) return;

    let timer = 0;
    let letters = 0;
    let dot = 0;

    function typeLetter() {
      letters++;
      setShown(letters);
      timer = window.setTimeout(
        letters < TYPING_TEXT.length ? typeLetter : cycleDots,
        TYPING_LETTER_MS,
      );
    }

    function cycleDots() {
      dot = (dot % 3) + 1;
      setDots(dot);
      timer = window.setTimeout(cycleDots, dot === 3 ? TYPING_DOT_MS * 2 : TYPING_DOT_MS);
    }

    timer = window.setTimeout(typeLetter, TYPING_LETTER_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const text = reduced ? `${TYPING_TEXT}...` : TYPING_TEXT.slice(0, shown) + ".".repeat(dots);

  return <span className="home-chat__typing">{text || "\u00a0"}</span>;
}

/** A placeholder that holds still: a case study's prompt, or the sheet's. */
function StaticPlaceholder({ text }: { text: string }) {
  return (
    <span
      className="home-chat__placeholder text-placeholder pointer-events-none absolute inset-0 flex items-center text-sm leading-[18px] font-normal"
      aria-hidden="true"
    >
      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{text}</span>
    </span>
  );
}

/** The send button's return-key glyph. */
export function ReturnKeyIcon() {
  return (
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
      <path d="M4 14L16 14C18.2091 14 20 12.2091 20 10L20 6" />
      <path d="M8 18L4 14L8 10" />
    </svg>
  );
}

function CardArrow({ className }: { className: string }) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 21.6 21.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15.302 6.3L6.302 15.3" />
      <path d="M8.102 6.3L15.302 6.3V13.5" />
    </svg>
  );
}

/**
 * A reply's link to a project, from the "Mobile Chat Link" frame: the
 * project's still, its name, and "Read case study" (or "View website" when it
 * has no case study). A case study opens in the shell's panel; a live site
 * opens in a new tab. The terminal theme drops the card for a lavender link
 * with the arrow beside it (paper-home.css).
 */
function ProjectCard({
  slug,
  href,
  pressHandlers,
}: {
  slug: NonNullable<ChatMessage["project"]>;
  href: string;
  pressHandlers: Record<string, unknown>;
}) {
  const project = PROJECT_BY_SLUG.get(slug);
  if (!project) return null;
  const external = /^https?:\/\//.test(href);
  const action = external ? "View website" : "Read case study";

  const content = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={project.thumb}
        width={125}
        height={72}
        alt=""
        loading="lazy"
        className="home-chat__card-thumb"
      />
      <span className="home-chat__card-copy">
        <span className="home-chat__card-title">{project.title}</span>
        <span className="home-chat__card-action-row">
          <span className="home-chat__card-action">{action}</span>
          <CardArrow className="home-chat__card-arrow home-chat__card-arrow--inline" />
        </span>
      </span>
      <CardArrow className="home-chat__card-arrow home-chat__card-arrow--end" />
    </>
  );

  if (external) {
    return (
      <a
        className="home-chat__card"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${project.title}: ${action}`}
        {...pressHandlers}
      >
        {content}
      </a>
    );
  }

  return (
    <Link className="home-chat__card" href={href} aria-label={`${project.title}: ${action}`} {...pressHandlers}>
      {content}
    </Link>
  );
}

/** The terminal theme's prompt: a chevron before the composer and each sent line. */
function PromptChevron() {
  return (
    <svg
      className="home-chat__prompt"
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
      <path d="M10 6L16 12L10 18" />
    </svg>
  );
}

/**
 * The chat's top bar: today's date and the time in New York, where Usmaan
 * is, kept to the minute. Rendered on the client only, since a prerendered
 * page would otherwise carry the build's date.
 */
const NY_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const NY_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function subscribeToMinute(onChange: () => void) {
  let timer = 0;
  function arm() {
    timer = window.setTimeout(() => {
      onChange();
      arm();
    }, 60_000 - (Date.now() % 60_000));
  }
  arm();
  return () => window.clearTimeout(timer);
}

function minuteSnapshot() {
  return Math.floor(Date.now() / 60_000);
}

function DateStamp() {
  const minute = useSyncExternalStore(subscribeToMinute, minuteSnapshot, () => 0);
  const now = minute ? new Date(minute * 60_000) : null;

  return (
    <p
      className="home-chat__stamp text-shell-ink flex min-h-[38px] items-center gap-2.5 px-[15px] py-2.5 text-sm leading-[1.28571]"
      aria-label={now ? "Date and time in New York" : undefined}
    >
      {now && (
        <>
          <time dateTime={now.toISOString()}>{NY_DATE.format(now)}</time>
          <span>{NY_TIME.format(now).replace(/\s/g, "")}</span>
        </>
      )}
    </p>
  );
}

const TYPE_MS = 55;
const DELETE_MS = 28;
const HOLD_MS = 2200;
/** The beat between the old phrase's tail going and the new one starting. */
const RETYPE_DELAY_MS = 300;

function sharedPrefix(a: string, b: string) {
  let length = 0;
  while (length < a.length && a[length] === b[length]) length++;
  return length;
}

/**
 * The composer's placeholder, drawn over the empty field: each phrase is
 * typed out, held, and deleted back to the opening it shares with the next
 * ("Ask me about my ") before that one is typed. It starts on the first phrase
 * in full, as the server renders it, and stays there with reduced motion. The
 * field's own aria-label says the same, so this is hidden from assistive tech.
 */
export function TypedPlaceholder({ focused }: { focused: boolean }) {
  const [text, setText] = useState(CHAT_PLACEHOLDERS[0]);
  const [holding, setHolding] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = window.setTimeout(() => setReduced(true), 0);
      return () => window.clearTimeout(id);
    }

    let phrase = 0;
    let length = CHAT_PLACEHOLDERS[0].length;
    let timer = 0;
    let next: (() => void) | null = null;

    function schedule(run: () => void, ms: number) {
      next = run;
      if (!document.hidden) timer = window.setTimeout(run, ms);
    }

    function hold() {
      setHolding(true);
      schedule(erase, HOLD_MS);
    }

    function erase() {
      setHolding(false);
      const current = CHAT_PLACEHOLDERS[phrase];
      const upcoming = CHAT_PLACEHOLDERS[(phrase + 1) % CHAT_PLACEHOLDERS.length];
      if (length > sharedPrefix(current, upcoming)) {
        length--;
        setText(current.slice(0, length));
        schedule(erase, DELETE_MS);
        return;
      }
      phrase = (phrase + 1) % CHAT_PLACEHOLDERS.length;
      schedule(type, RETYPE_DELAY_MS);
    }

    function type() {
      const current = CHAT_PLACEHOLDERS[phrase];
      length++;
      setText(current.slice(0, length));
      if (length < current.length) schedule(type, TYPE_MS + Math.random() * 40);
      else hold();
    }

    // A background tab throttles timers into a stutter, so stop the loop there
    // and pick it up from the same step on return.
    function onVisibilityChange() {
      window.clearTimeout(timer);
      if (!document.hidden && next) timer = window.setTimeout(next, TYPE_MS);
    }

    hold();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // A phrase longer than the field keeps its start and trails off, as a native
  // placeholder does: the command word is the part that has to stay readable.
  // Each letter is its own span so it can arrive lit and fade behind the
  // caret. Keyed by position: a shared opening is never deleted, so it never
  // remounts, while every retyped letter is a fresh mount and lights up again.
  return (
    <span
      className="home-chat__placeholder pointer-events-none absolute inset-0 flex items-center text-sm leading-[18px] font-normal text-placeholder"
      aria-hidden="true"
    >
      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
        {Array.from(text, (letter, index) => (
          <span key={index} className="home-chat__letter">
            {letter}
          </span>
        ))}
        {!reduced && !focused && (
          <span className={`home-chat__caret${holding ? " is-blinking" : ""}`} />
        )}
      </span>
    </span>
  );
}

/**
 * The script's links as a row of icon tiles, from the "Homepage Chat Desktop"
 * frames: at rest they sit stacked and fanned, the first on top, and a hover or
 * keyboard focus spreads them into a row (paper-home.css). Touch has no hover,
 * so there the first tap on the stack spreads it, and a tap outside folds it
 * back; once spread, a tap opens the link.
 */
function ConnectLinks({ links }: { links: ChatMessage[] }) {
  const [spread, setSpread] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const lastPointer = useRef("mouse");

  useEffect(() => {
    if (!spread) return;

    function onPointerDown(event: globalThis.PointerEvent) {
      if (!listRef.current?.contains(event.target as Node)) setSpread(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [spread]);

  return (
    <li className="home-chat__row">
      <ul
        ref={listRef}
        className={`home-chat__links${spread ? " is-spread" : ""}`}
        style={{ "--n": links.length } as CSSProperties}
        aria-label="Connect with Usmaan"
        onPointerDown={(event) => {
          lastPointer.current = event.pointerType;
        }}
        onClickCapture={(event) => {
          if (spread || lastPointer.current === "mouse") return;
          event.preventDefault();
          setSpread(true);
        }}
      >
        {links.map((link, index) => (
          <li
            key={link.id}
            className="home-chat__link"
            style={{ zIndex: links.length - index, "--i": index } as CSSProperties}
          >
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={link.text}
              title={link.text}
              className="bg-bubble text-ink"
            >
              {link.icon && <ChatIconGlyph icon={link.icon} />}
            </a>
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * One bubble and its tapback. The corner button is the way in on a pointer or
 * keyboard. On touch, where nothing hovers, a tap on a text bubble opens the
 * same picker, and a long press does on any bubble (a tap on a link bubble has
 * to stay the link). A double click with a mouse hearts a text bubble, as it
 * does in Messages.
 */
function ChatBubble({
  bubble,
  reaction,
  open,
  onOpen,
  onClose,
  onReact,
}: {
  bubble: Bubble;
  reaction: Reaction | undefined;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onReact: (reaction: Reaction) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const swallowClick = useRef(false);
  const lastPointer = useRef("mouse");

  const sent = bubble.from === "me";

  // A layout effect, so the picker is placed before it is first painted.
  useLayoutEffect(() => {
    if (!open) return;

    const picker = pickerRef.current;
    // The picker hangs off the bubble's left edge, which on a short bubble
    // already carries it out past the corner button. A bubble wider than the
    // picker would leave it stranded at the far end from that button, so
    // there it lines up with the bubble's right edge instead.
    const wrap = wrapRef.current;
    if (picker && wrap) picker.classList.toggle("is-end", wrap.offsetWidth > picker.offsetWidth);

    (
      picker?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
      picker?.querySelector<HTMLButtonElement>("button")
    )?.focus();

    function onPointerDown(event: globalThis.PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) onClose();
    }

    document.addEventListener("pointerdown", onPointerDown);

    const trigger = triggerRef.current;
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      // The picker held focus and is now gone. If nothing else took it (a click
      // on empty page, say), hand it back to the button that opened the picker
      // rather than leaving it on <body>.
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (!active || active === document.body) trigger?.focus({ preventScroll: true });
      });
    };
    // onClose is a fresh closure each render; it only ever clears the open id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => cancelPress(), []);

  function cancelPress() {
    if (!press.current) return;
    window.clearTimeout(press.current.timer);
    press.current = null;
  }

  function handlePointerDown(event: PointerEvent) {
    swallowClick.current = false;
    lastPointer.current = event.pointerType;
    if (event.pointerType === "mouse") return;

    cancelPress();
    press.current = {
      x: event.clientX,
      y: event.clientY,
      timer: window.setTimeout(() => {
        press.current = null;
        // The press was for the picker, so the link under it must not open.
        swallowClick.current = true;
        onOpen();
      }, LONG_PRESS_MS),
    };
  }

  function handlePointerMove(event: PointerEvent) {
    const start = press.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancelPress();
  }

  function handlePickerKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;

    const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowRight" ? 1 : -1;
    event.preventDefault();
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  }

  function choose(next: Reaction) {
    onReact(next);
    triggerRef.current?.focus();
  }

  const pressHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    onPointerLeave: cancelPress,
    onContextMenu: (event: React.MouseEvent) => {
      if (press.current || swallowClick.current) event.preventDefault();
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  const content = (
    <>
      {bubble.icon && <ChatIconGlyph icon={bubble.icon} />}
      <span lang={bubble.lang} dir="auto">
        {bubble.text}
      </span>
    </>
  );

  return (
    <li className={`home-chat__row${sent ? " is-sent" : ""}`}>
      <div
        ref={wrapRef}
        className={`home-chat__wrap${reaction ? " has-reaction" : ""}${open ? " is-open" : ""}`}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          onClose();
          triggerRef.current?.focus();
        }}
        onBlur={(event) => {
          // Tabbing on past the picker closes it; focus is already on its way
          // to the next control, so there is nothing to restore.
          const next = event.relatedTarget;
          if (open && next instanceof Node && !event.currentTarget.contains(next)) onClose();
        }}
      >
        {bubble.project && bubble.href ? (
          <ProjectCard slug={bubble.project} href={bubble.href} pressHandlers={pressHandlers} />
        ) : bubble.href ? (
          <a
            href={bubble.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BUBBLE_RECEIVED} no-underline`}
            {...pressHandlers}
          >
            {content}
          </a>
        ) : (
          <p
            className={sent ? BUBBLE_SENT : BUBBLE_RECEIVED}
            onClick={() => {
              // Touch and pen only: a mouse has the corner button on hover.
              if (lastPointer.current === "mouse") return;
              if (open) onClose();
              else onOpen();
            }}
            onDoubleClick={() => {
              // On touch the first tap has already opened the picker.
              if (lastPointer.current !== "mouse") return;
              window.getSelection()?.removeAllRanges();
              onReact("heart");
            }}
            {...pressHandlers}
          >
            {sent && <PromptChevron />}
            {sent && <span className="sr-only">You: </span>}
            {content}
          </p>
        )}

        <button
          ref={triggerRef}
          type="button"
          className="home-chat__tapback"
          aria-label={
            reaction
              ? `Your reaction: ${REACTION_LABELS[reaction]}. Change reaction`
              : "Add reaction"
          }
          aria-expanded={open}
          onClick={() => (open ? onClose() : onOpen())}
        >
          {reaction ? <ReactionGlyph reaction={reaction} /> : <AddReactionGlyph />}
        </button>

        {open && (
          <div
            ref={pickerRef}
            className="home-chat__picker"
            role="group"
            aria-label="Reactions"
            onKeyDown={handlePickerKeyDown}
          >
            {REACTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-label={REACTION_LABELS[option]}
                aria-pressed={reaction === option}
                onClick={() => choose(option)}
              >
                <ReactionGlyph reaction={option} />
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * The six tapbacks, drawn the way current iOS does: its own coloured marks
 * rather than the emoji keyboard's. The thumbs are the system emoji, which is
 * what iOS uses too; the heart and the three lettered marks are drawn here so
 * they keep their pink, blue, red, and purple on every platform.
 */
function ReactionGlyph({ reaction }: { reaction: Reaction }) {
  switch (reaction) {
    case "heart":
      return (
        <svg className="home-chat__glyph-heart" viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <linearGradient id="home-chat-heart" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffa3d1" />
              <stop offset="1" stopColor="#ff5aa9" />
            </linearGradient>
          </defs>
          <path
            fill="url(#home-chat-heart)"
            d="M12 21.2c-.4 0-.8-.1-1.1-.4C6.3 17.300 2 13.700 2 9.300 2 6.300 4.300 4 7.200 4c1.900 0 3.700 1 4.800 2.600C13.100 5 14.900 4 16.800 4 19.700 4 22 6.300 22 9.300c0 4.400-4.300 8-8.900 11.500-.3.300-.7.400-1.100.4Z"
          />
        </svg>
      );
    case "up":
      return (
        <span className="home-chat__emoji" aria-hidden="true">
          {"\u{1F44D}"}
        </span>
      );
    case "down":
      return (
        <span className="home-chat__emoji" aria-hidden="true">
          {"\u{1F44E}"}
        </span>
      );
    case "haha":
      return (
        <span className="home-chat__glyph-text home-chat__glyph-text--haha" aria-hidden="true">
          HA
          <br />
          HA
        </span>
      );
    case "emphasis":
      return (
        <span className="home-chat__glyph-text home-chat__glyph-text--emphasis" aria-hidden="true">
          !!
        </span>
      );
    case "question":
      return (
        <span className="home-chat__glyph-text home-chat__glyph-text--question" aria-hidden="true">
          ?
        </span>
      );
  }
}

function AddReactionGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 11v1a10 10 0 1 1-9-10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <path d="M9 9h.01M15 9h.01" />
      <path d="M16 5h6M19 2v6" />
    </svg>
  );
}

/**
 * The 14px marks of the connect tiles and of the replies' link bubbles.
 * LinkedIn and Instagram keep their brand colours, as the frame draws them;
 * the rest take the ink so they survive the dark theme.
 */
export function ChatIconGlyph({ icon, size: px = 14 }: { icon: ChatIcon; size?: number }) {
  const size = {
    width: px,
    height: px,
    className: "shrink-0",
    "aria-hidden": true,
  } as const;

  switch (icon) {
    case "linkedin":
      return (
        <svg {...size} viewBox="0 0 256 256">
          <path
            fill="#0A66C2"
            d="M218.123 218.127h-37.931v-59.403c0-14.165-.253-32.4-19.728-32.4-19.756 0-22.779 15.434-22.779 31.369v60.43h-37.93V95.967h36.413v16.694h.51a39.907 39.907 0 0 1 35.928-19.733c38.445 0 45.533 25.288 45.533 58.186l-.016 67.013ZM56.955 79.27c-12.157.002-22.014-9.852-22.016-22.009-.002-12.157 9.851-22.014 22.008-22.016 12.157-.003 22.014 9.851 22.016 22.008A22.013 22.013 0 0 1 56.955 79.27m18.966 138.858H37.95V95.967h37.97v122.16ZM237.033.018H18.89C8.58-.098.125 8.161-.001 18.471v219.053c.122 10.315 8.576 18.582 18.89 18.474h218.144c10.336.128 18.823-8.139 18.966-18.474V18.454c-.147-10.33-8.635-18.588-18.966-18.453"
          />
        </svg>
      );
    case "instagram":
      // Four stacked gradients: kept as a file rather than inlined.
      // eslint-disable-next-line @next/next/no-img-element
      return <img {...size} src="/hero/icon-instagram.svg" alt="" />;
    case "github":
      return (
        <svg {...size} viewBox="0 0 1024 1024" fill="currentColor">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M512 0C229.12 0 0 229.12 0 512c0 226.56 146.56 417.92 350.08 485.76 25.6 4.48 35.2-10.88 35.2-24.32 0-12.16-.64-52.48-.64-95.36-128.64 23.68-161.92-31.36-172.16-60.16-5.76-14.72-30.72-60.16-52.48-72.32-17.92-9.6-43.52-33.28-.64-33.92 40.32-.64 69.12 37.12 78.72 52.48 46.08 77.44 119.68 55.68 149.12 42.24 4.48-33.28 17.92-55.68 32.64-68.48-113.92-12.8-232.96-56.96-232.96-252.8 0-55.68 19.84-101.76 52.48-137.6-5.12-12.8-23.04-65.28 5.12-135.68 0 0 42.88-13.44 140.8 52.48 40.96-11.52 84.48-17.28 128-17.28s87.04 5.76 128 17.28c97.92-66.56 140.8-52.48 140.8-52.48 28.16 70.4 10.24 122.88 5.12 135.68 32.64 35.84 52.48 81.28 52.48 137.6 0 196.48-119.68 240-233.6 252.8 18.56 16 34.56 46.72 34.56 94.72 0 68.48-.64 123.52-.64 140.8 0 13.44 9.6 29.44 35.2 24.32C877.44 929.92 1024 737.92 1024 512 1024 229.12 794.88 0 512 0"
          />
        </svg>
      );
    case "x":
      return (
        <svg {...size} viewBox="0 0 1200 1227" fill="currentColor">
          <path d="M714.163 519.284 1160.89 0h-105.86L667.137 450.887 357.328 0H0l468.492 681.821L0 1226.37h105.866l409.625-476.152 327.181 476.152H1200L714.137 519.284h.026ZM569.165 687.828l-47.468-67.894-377.686-540.24h162.604l304.797 435.991 47.468 67.894 396.2 566.721H892.476L569.165 687.854v-.026Z" />
        </svg>
      );
    case "resume":
      return (
        <svg
          {...size}
          viewBox="0 0 21 21"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4.375 3.5C4.375 3.017 4.767 2.625 5.25 2.625H12.25L16.625 7V17.5C16.625 17.983 16.233 18.375 15.75 18.375H5.25C4.767 18.375 4.375 17.983 4.375 17.5V3.5Z" />
          <path d="M11.375 2.625V7.875H16.625" />
          <path d="M13.125 11.375L7.875 11.375" />
          <path d="M8.75 7.875L7.875 7.875" />
          <path d="M13.125 14.875L7.875 14.875" />
        </svg>
      );
    case "arena":
      return (
        <svg {...size} viewBox="0 0 84 84" fill="currentColor">
          <path d="m71.51 42.82c-0.72-0.58-0.72-1.5 0-2.06l11.74-9.23c0.78-0.62 0.94-1.48 0.55-2.06-0.4-0.6-1.28-0.82-2.16-0.5l-13.830 5.6c-0.91 0.35-1.66-0.1-1.78-1.08l-1.95-14.76c-0.14-1.12-0.84-1.73-1.61-1.73-0.73 0-1.36 0.65-1.5 1.73l-2.08 14.76c-0.12 0.98-0.93 1.38-1.77 1.06l-13.61-5.42c-1.13-0.43-2-0.43-3.17 0l-13.46 5.42c-0.87 0.32-1.65-0.08-1.77-1.06l-2.08-14.76c-0.14-1.08-0.77-1.73-1.51-1.73-0.76 0-1.42 0.61-1.55 1.73l-2.02 14.76c-0.1 0.98-0.88 1.41-1.77 1.08l-13.82-5.6c-0.88-0.32-1.76-0.1-2.16 0.5-0.39 0.58-0.17 1.46 0.55 2.06l11.74 9.23c0.75 0.56 0.72 1.5 0 2.06l-11.74 9.25c-0.8 0.67-0.92 1.55-0.53 2.15 0.4 0.64 1.29 0.92 2.19 0.59l13.68-5.47c0.86-0.35 1.65 0.07 1.74 1.05l1.99 14.78c0.15 1.18 0.92 1.83 1.7 1.83 0.83 0 1.59-0.67 1.74-1.83l1.99-14.78c0.11-0.98 0.86-1.37 1.68-1.050l13.45 5.33c1.24 0.43 2.14 0.43 3.31 0l13.36-5.33c0.84-0.35 1.62 0.07 1.72 1.05l2 14.78c0.15 1.16 0.92 1.83 1.7 1.83 0.82 0 1.57-0.65 1.74-1.83l1.98-14.78c0.1-0.98 0.86-1.4 1.7-1.05l13.8 5.47c0.9 0.33 1.79 0.05 2.14-0.59 0.39-0.64 0.2-1.51-0.58-2.15l-11.74-9.25zm-17.97 0.14-10.23 7.88c-0.94 0.67-1.8 0.63-2.71 0l-10.1-7.88c-0.84-0.67-0.75-1.58 0.07-2.18l10.18-7.99c0.86-0.58 1.69-0.55 2.5 0l10.24 8.030c0.88 0.62 0.85 1.52 0.05 2.14z" />
        </svg>
      );
  }
}
