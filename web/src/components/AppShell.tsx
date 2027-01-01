"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import ContactView from "@/components/ContactView";
import HomeChat, {
  ChatIconGlyph,
  DateStamp,
  ReturnKeyIcon,
  TypedPlaceholder,
  type ChatTopic,
} from "@/components/HomeChat";
import PanelResizer from "@/components/PanelResizer";
import ShellAvatar from "@/components/ShellAvatar";
import AppearanceToggles from "@/components/ThemeToggle";
import { trackDrawer } from "@/lib/mobileDrawer";
import { trackSheetDrag } from "@/lib/sheetDrag";
import { CONNECT_LINKS } from "@/data/heroChat";
import { projects } from "@/data/projects";
import {
  CHAT_INTRO_DONE_EVENT,
  CHAT_REVEAL_PAGE_EVENT,
  CHAT_SHEET_OPEN_EVENT,
  CONTACT_OPEN_EVENT,
} from "@/lib/shellEvents";
import { PHONE_QUERY, isPhone } from "@/lib/shellLayout";

/** Which sidebar link reads as the current page; case studies have none. */
type NavTab = "home" | "about" | "explorations" | "contact";

const ICON = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const LINKS: {
  id: NavTab | "references";
  label: string;
  href: string;
  icon: ReactNode;
}[] = [
  {
    id: "home",
    label: "Home",
    href: "/",
    icon: (
      <svg {...ICON}>
        <path d="M5 9.5V20C5 20.552 5.448 21 6 21H18C18.552 21 19 20.552 19 20V9.5" />
        <path d="M14 15H10V21H14V15Z" />
        <path d="M3 11L12 3L21 11" />
      </svg>
    ),
  },
  {
    id: "about",
    label: "About",
    href: "/about/",
    icon: (
      <svg {...ICON}>
        <path d="M12 11C14.209 11 16 9.209 16 7C16 4.791 14.209 3 12 3C9.791 3 8 4.791 8 7C8 9.209 9.791 11 12 11Z" />
        <path d="M19 21V19C19 16.791 17.209 15 15 15H9C6.791 15 5 16.791 5 19V21" />
      </svg>
    ),
  },
  {
    id: "explorations",
    label: "Explorations",
    href: "/explorations/",
    icon: (
      <svg {...ICON}>
        <path d="M12 18C11.172 18 10.5 18.871 10.5 19.944C10.5 21.333 12 23 12 23C12 23 13.5 21.333 13.5 19.944C13.5 18.871 12.828 18 12 18Z" />
        <path d="M12 8H12.01" />
        <path d="M10.5 14.5H13.5M10.5 14.5L8 17.5L5 12.5L8.839 11M10.5 14.5C10.045 13.931 9.279 12.648 8.839 11M13.5 14.5C14.167 13.667 15.5 11.3 15.5 8.5C15.5 5.7 13.167 3 12 2C10.833 3 8.5 5.7 8.5 8.5C8.5 9.389 8.634 10.234 8.839 11M13.5 14.5C13.955 13.931 14.721 12.648 15.161 11L19 12.5L16 17.5L13.5 14.5Z" />
      </svg>
    ),
  },
  {
    id: "references",
    label: "References",
    href: "/references/",
    icon: (
      <svg {...ICON}>
        <rect x="7.234" y="2.615" width="4.727" height="8.273" rx="1" transform="rotate(15 7.234 2.615)" />
        <path d="M10.793 8C15.077 8.601 21.868 12.83 15.793 21" />
        <path d="M6.292 16H10.293" />
        <path d="M3.292 21H21.293" />
      </svg>
    ),
  },
  {
    id: "contact",
    label: "Contact",
    href: "/contact/",
    icon: (
      <svg {...ICON}>
        <path d="M3 6C3 5.448 3.448 5 4 5H20C20.552 5 21 5.448 21 6V18C21 18.552 20.552 19 20 19H4C3.448 19 3 18.552 3 18V6Z" />
        <path d="M4 6L12 13L20 6" />
      </svg>
    ),
  },
];

/** "/about/" and "/about" are the same page. */
function normalize(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

function currentTab(path: string): NavTab | null {
  if (path === "/") return "home";
  if (path === "/about") return "about";
  if (path === "/explorations") return "explorations";
  if (path === "/contact") return "contact";
  return null;
}

/** On a case study, the project the chat is about. */
function topicFor(path: string): ChatTopic | undefined {
  const project = projects.find(({ caseHref }) => caseHref && normalize(caseHref) === path);
  if (!project) return undefined;
  return {
    slug: project.slug,
    label: project.title,
    placeholder: `Ask about ${project.shortName ?? project.title}`,
  };
}

/** The phone layout's docked composer prompts for what the page is about. */
function dockPlaceholder(path: string, topic: ChatTopic | undefined) {
  if (topic) return topic.placeholder;
  if (path === "/about") return "Ask about my background";
  return "Ask me about my work";
}

const INTRO_READING_TIME_MS = 3500;
/** How long a phone visitor has with the homepage before the chat comes up. */
const INTRO_SHEET_DELAY_MS = 5500;

type Sheet = "chat" | "contact" | null;

/**
 * The desktop rail's connect links, from the "Nav bar - Compact" frame: one
 * square tile per link, the label shown as a tip beside it on hover.
 */
function ConnectRail() {
  return (
    <ul className="app-shell__connect" aria-label="Connect with Usmaan">
      {CONNECT_LINKS.map((link) => (
        <li key={link.id}>
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.text}
            data-tip={link.text}
            className="app-shell__connect-link"
          >
            <ChatIconGlyph icon={link.icon} size={16} />
          </a>
        </li>
      ))}
    </ul>
  );
}

function CloseIcon() {
  return (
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
      <path d="M18 6L6 18M6 6L18 18" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeMiterlimit="10"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 3H4C3.44772 3 3 3.44772 3 4V20C3 20.5523 3.44772 21 4 21H20C20.5523 21 21 20.5523 21 20V4C21 3.44772 20.5523 3 20 3Z" />
      <path d="M15 3V21" />
    </svg>
  );
}

/**
 * The frame every page but References shares.
 *
 * Desktop, from the "Nav bar - Compact" frame: one card holding a narrow rail
 * (the portrait, the connect links, the appearance toggles at its foot), the
 * site links as a row of tabs across the top, and under them the chat and the
 * panel on the right, which is the only part that changes from route to
 * route — the work list, a case study, About, Explorations, or the contact
 * form.
 *
 * Phones and tablets, from the "Mobile" frames: the panel is the page, under a
 * top bar with the portrait, name and a menu button, and over a composer
 * docked to the foot of the screen. The rail becomes a menu that slides in
 * from the right, carrying the site links instead of the connect links (those
 * are in the chat's intro there); sending from the docked composer slides the chat up as a
 * sheet; Contact slides the contact form up as a sheet of its own.
 *
 * It is rendered by the (shell) route group's layout, so it stays mounted
 * while the visitor moves between pages with client-side navigation: each case
 * study starts its own conversation, and only the homepage plays the intro. References opens in a tab of its own, outside the
 * shell.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const path = normalize(usePathname());
  const router = useRouter();
  const current = currentTab(path);
  const topic = useMemo(() => topicFor(path), [path]);
  const panelRef = useRef<HTMLElement>(null);
  // Set while the chat sheet is up on its own, for the intro on first load;
  // anything the visitor does in it keeps it open.
  const introSheet = useRef(false);
  const landingPath = useRef(path);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);

  const shellRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLElement>(null);
  const chatRef = useRef<HTMLElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  const topbarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenuRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const mobile = window.matchMedia(PHONE_QUERY);
    let stopTracking: (() => void) | undefined;
    function sync() {
      stopTracking?.();
      if (!mobile.matches) {
        setMenuOpen(false);
        setSheet(null);
        return;
      }
      if (sheet || !shellRef.current || !sideRef.current || !topbarRef.current) return;
      stopTracking = trackDrawer(shellRef.current, sideRef.current, topbarRef.current, menuOpen, nextOpen => {
        if (nextOpen) flushSync(() => setMenuOpen(true));
        else if (menuOpen) dismissMenu();
      });
    }
    sync();
    mobile.addEventListener("change", sync);
    return () => {
      stopTracking?.();
      mobile.removeEventListener("change", sync);
    };
  }, [menuOpen, sheet, path]);

  useEffect(() => {
    if (menuOpen) closeMenuRef.current?.focus({ preventScroll: true });
  }, [menuOpen]);

  // The desktop tabs' indicator slides to the current page's tab. It lands
  // without a slide on first paint, and fades out on pages with no tab (case
  // studies), coming back in place rather than sliding from where it was.
  const indicatorShown = useRef(false);
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    if (!tabs) return;

    function place() {
      if (!tabs) return;
      const active = tabs.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active || active.offsetWidth === 0) {
        tabs.style.setProperty("--tab-opacity", "0");
        indicatorShown.current = false;
        return;
      }
      const snap = !indicatorShown.current;
      if (snap) tabs.setAttribute("data-snap", "");
      tabs.style.setProperty("--tab-x", `${active.offsetLeft}px`);
      tabs.style.setProperty("--tab-width", `${active.offsetWidth}px`);
      tabs.style.setProperty("--tab-opacity", "1");
      indicatorShown.current = true;
      if (snap) {
        // Commit the jump before transitions come back on.
        void tabs.offsetWidth;
        tabs.removeAttribute("data-snap");
      }
    }

    place();
    const observer = new ResizeObserver(place);
    observer.observe(tabs);
    return () => observer.disconnect();
  }, [current]);

  function dismissMenu() {
    flushSync(() => setMenuOpen(false));
    menuButtonRef.current?.focus({ preventScroll: true });
  }

  // A new page closes whatever was open over the last one and starts at the
  // top, unless it was asked for a spot.
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setMenuOpen(false);
    setSheet(null);
  }

  useEffect(() => {
    if (window.location.hash) return;
    panelRef.current?.scrollTo({ top: 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [path]);

  // The page behind an open menu or sheet holds still, and Escape closes it.
  const covered = menuOpen || sheet !== null;
  useEffect(() => {
    if (!covered) return;
    const root = document.documentElement;
    root.classList.add("is-shell-covered");

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (menuOpen) dismissMenu();
      setSheet(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      root.classList.remove("is-shell-covered");
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [covered, menuOpen]);

  // The contact sheet is outside the card, so its background can be made
  // inert as a unit. Keep Tab inside and restore focus to a visible control.
  useEffect(() => {
    if (sheet !== "contact" || !isPhone()) return;
    const dialog = contactRef.current;
    if (!dialog) return;
    const fallback = menuButtonRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const background = [topbarRef.current, shellRef.current?.querySelector<HTMLElement>(".app-shell__card"),
      shellRef.current?.querySelector<HTMLElement>(".app-shell__dock")].filter((node): node is HTMLElement => !!node);
    const wasInert = background.map(node => node.inert);
    background.forEach(node => { node.inert = true; });
    dialog.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    function trap(event: KeyboardEvent) {
      if (event.key !== "Tab" || !dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]',
      )).filter(node => node.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!dialog.contains(document.activeElement) ||
          (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
    document.addEventListener("keydown", trap);
    return () => {
      background.forEach((node, index) => { node.inert = wasInert[index]; });
      document.removeEventListener("keydown", trap);
      const visible = previous?.isConnected && previous.getClientRects().length &&
        getComputedStyle(previous).visibility !== "hidden" && !previous.closest("[inert]");
      (visible ? previous : fallback)?.focus({ preventScroll: true });
    };
  }, [sheet]);

  useEffect(() => {
    function revealPage() {
      if (!isPhone()) return;
      introSheet.current = false;
      flushSync(() => {
        setMenuOpen(false);
        setSheet(null);
      });
    }
    window.addEventListener(CHAT_REVEAL_PAGE_EVENT, revealPage);
    return () => window.removeEventListener(CHAT_REVEAL_PAGE_EVENT, revealPage);
  }, []);

  // An open sheet can be pulled down by its header to close it.
  useEffect(() => {
    if (!sheet || !isPhone()) return;
    const element = sheet === "chat" ? chatRef.current : contactRef.current;
    const handle = element?.querySelector<HTMLElement>(".app-shell__sheet-head");
    if (!element || !handle) return;
    return trackSheetDrag(element, handle, scrimRef.current, () => {
      introSheet.current = false;
      flushSync(() => setSheet(null));
    });
  }, [sheet]);

  // Contact from the chat: the panel on desktop, the sheet on phones.
  useEffect(() => {
    function onContact() {
      if (isPhone()) {
        setMenuOpen(false);
        setSheet("contact");
      } else {
        router.push("/contact/");
      }
    }
    window.addEventListener(CONTACT_OPEN_EVENT, onContact);
    return () => window.removeEventListener(CONTACT_OPEN_EVENT, onContact);
  }, [router]);

  // Phones: the chat comes up on its own for the introduction a few seconds
  // into a fresh load, then slides away a beat after its last bubble lands.
  // From then on it only opens when the visitor taps the docked composer.
  useEffect(() => {
    if (!isPhone() || landingPath.current !== "/") return;
    introSheet.current = true;

    let raised = false;
    let done = false;
    let closeTimer = 0;

    const raiseTimer = window.setTimeout(() => {
      // Not over a page the visitor has moved on to, or a menu or sheet
      // they have opened in the meantime.
      if (!introSheet.current || window.location.pathname !== "/") {
        introSheet.current = false;
        return;
      }
      if (shellRef.current?.classList.contains("is-menu-open")) {
        introSheet.current = false;
        return;
      }
      raised = true;
      setSheet((open) => open ?? "chat");
      scheduleClose();
    }, INTRO_SHEET_DELAY_MS);

    // Read for INTRO_READING_TIME_MS once the sheet is up and the last bubble
    // has landed, whichever comes later.
    function scheduleClose() {
      if (!raised || !done) return;
      closeTimer = window.setTimeout(() => {
        if (!introSheet.current) return;
        introSheet.current = false;
        setSheet((open) => (open === "chat" ? null : open));
      }, INTRO_READING_TIME_MS);
    }

    function onIntroDone() {
      if (!introSheet.current) return;
      done = true;
      scheduleClose();
    }
    window.addEventListener(CHAT_INTRO_DONE_EVENT, onIntroDone);
    return () => {
      window.removeEventListener(CHAT_INTRO_DONE_EVENT, onIntroDone);
      window.clearTimeout(raiseTimer);
      window.clearTimeout(closeTimer);
    };
  }, []);

  // The phone intro waits for its sheet before it starts typing.
  useEffect(() => {
    if (sheet === "chat") window.dispatchEvent(new Event(CHAT_SHEET_OPEN_EVENT));
  }, [sheet]);

  /**
   * Taps on the docked composer open the chat sheet and move straight into its
   * field. The sheet is committed synchronously so the field is focusable
   * inside the tap itself, which is what lets a phone raise the keyboard.
   */
  function openChat() {
    introSheet.current = false;
    flushSync(() => {
      setMenuOpen(false);
      setSheet("chat");
    });
    document
      .querySelector<HTMLInputElement>(".app-shell__chat .home-chat__composer input")
      ?.focus({ preventScroll: true });
  }

  /** The site links, as the desktop tabs or the phone menu's list. */
  function siteLinks(className: string) {
    return LINKS.map((link) => {
      const content = (
        <>
          {link.icon}
          <span className="app-shell__link-label">{link.label}</span>
        </>
      );

      if (link.id === "references") {
        return (
          <a
            key={link.id}
            href={link.href}
            className={className}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMenuOpen(false)}
          >
            {content}
          </a>
        );
      }

      return (
        <Link
          key={link.id}
          href={link.href}
          className={className}
          aria-current={link.id === current ? "page" : undefined}
          onClick={(event) => {
            // Phones keep the page and slide the form up over it.
            if (link.id === "contact" && isPhone()) {
              event.preventDefault();
              setMenuOpen(false);
              setSheet("contact");
              return;
            }
            setMenuOpen(false);
          }}
        >
          {content}
        </Link>
      );
    });
  }

  return (
    <div
      ref={shellRef}
      className={`app-shell paper-home${menuOpen ? " is-menu-open" : ""}${sheet ? ` is-${sheet}-open` : ""}`}
    >
      <header ref={topbarRef} className="app-shell__topbar" inert={menuOpen}>
        <Link href="/" className="app-shell__home" aria-label="Usmaan Razzaq, home">
          <ShellAvatar compact />
        </Link>
        <button
          type="button"
          ref={menuButtonRef}
          className="app-shell__menu-button"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          onClick={() => {
            setSheet(null);
            setMenuOpen(true);
          }}
        >
          <MenuIcon />
        </button>
      </header>

      <div className="app-shell__card">
        <aside ref={sideRef} id="site-menu" className="app-shell__side">
          {/* The portrait sits level with the tabs: the tab strip's 8px top
              inset, then a band as tall as a tab, centring it on the labels. */}
          <div className="app-shell__side-head flex h-[46px] w-full shrink-0 items-center justify-center pt-[8px]">
            <Link href="/" className="app-shell__home" aria-label="Usmaan Razzaq, home">
              <ShellAvatar showName={false} />
            </Link>
          </div>
          <button
            ref={closeMenuRef}
            className="app-shell__drawer-close app-shell__menu-button"
            type="button"
            aria-label="Close menu"
            onClick={dismissMenu}
          >
            <CloseIcon />
          </button>

          <nav className="app-shell__nav" aria-label="Portfolio sections">
            {siteLinks("app-shell__link")}
          </nav>

          <ConnectRail />

          <AppearanceToggles />
        </aside>

        <div className="app-shell__main">
          <div className="app-shell__stamp">
            <DateStamp />
          </div>
          <nav ref={tabsRef} className="app-shell__tabs" aria-label="Portfolio sections">
            <span className="app-shell__tab-indicator" aria-hidden="true" />
            {siteLinks("app-shell__tab")}
          </nav>

          <div className="app-shell__body">
            <section
              ref={chatRef}
              className="app-shell__chat"
              aria-label="Chat with Usmaan"
              onPointerDown={() => {
                introSheet.current = false;
              }}
              onFocus={() => {
                introSheet.current = false;
              }}
            >
              <div className="app-shell__sheet-head">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/usmaan-avatar.jpg"
                    width={32}
                    height={32}
                    alt=""
                    className="home-chat__avatar bg-media border-avatar-edge block size-8 rounded-full border-[0.5px] object-cover"
                  />
                  <p className="text-shell-ink text-base">Chat with Usmaan</p>
                </div>
                <button
                  type="button"
                  className="app-shell__sheet-close"
                  aria-label="Close chat"
                  onClick={() => setSheet(null)}
                >
                  <CloseIcon />
                </button>
              </div>
              <HomeChat
                key={topic?.slug ?? (current === "home" ? "home" : "general")}
                topic={topic}
                showIntro={current === "home"}
              />
            </section>

            <PanelResizer />

            <main inert={menuOpen} id="panel" ref={panelRef} className="app-shell__panel">
              {children}
            </main>
          </div>
        </div>
      </div>

      <div className="app-shell__dock" inert={menuOpen}>
        <button
          type="button"
          className="app-shell__dock-field home-chat__composer"
          aria-label={`Message Usmaan: ${dockPlaceholder(path, topic)}`}
          aria-haspopup="dialog"
          onClick={openChat}
        >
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
          <span className="app-shell__dock-text">
            {path === "/" ? (
              <TypedPlaceholder focused={false} />
            ) : (
              <span className="app-shell__dock-static">{dockPlaceholder(path, topic)}</span>
            )}
          </span>
          <span
            className="home-chat__send bg-bubble-sent text-send-icon flex size-7.5 shrink-0 items-center justify-center rounded-pill"
            aria-hidden="true"
          >
            <ReturnKeyIcon />
          </span>
        </button>
      </div>

      <div className="app-shell__drawer-shade" aria-hidden="true" onClick={dismissMenu} />

      <div
        ref={scrimRef}
        className="app-shell__scrim"
        aria-hidden="true"
        onClick={() => {
          setMenuOpen(false);
          setSheet(null);
        }}
      />

      <div ref={contactRef} className="app-shell__contact-sheet" role="dialog" aria-modal={sheet === "contact" ? true : undefined} aria-label="Contact">
        <div className="app-shell__sheet-head is-end">
          <button
            type="button"
            className="app-shell__sheet-close"
            aria-label="Close contact form"
            onClick={() => setSheet(null)}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="app-shell__sheet-body">
          <ContactView headingId="contact-sheet-title" />
        </div>
      </div>
    </div>
  );
}
