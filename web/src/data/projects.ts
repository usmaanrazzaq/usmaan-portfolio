/**
 * The selected work list, copied verbatim from the homepage markup in the
 * static site. `slug` feeds the `data-work` attribute the media washes key off,
 * so it must keep matching the selectors in styles/paper-home.css.
 *
 * Every case study href resolves to a Next route. GoodReads and the Claude
 * Code sidebar are the former Explorations projects: they have no case study or
 * site, so their cards carry no links or buttons.
 */

export type ProjectMedia =
  | { kind: "image"; src: string; alt?: string; lazy?: boolean }
  | { kind: "video"; src: string; label: string; poster?: string }
  | { kind: "rented-showcase"; fallbackSrc: string };

export type Project = {
  slug:
    | "shifts"
    | "rented"
    | "nmya"
    | "adsum"
    | "dpr"
    | "otrs"
    | "wcm"
    | "goodreads"
    | "claude-sidebar";
  title: string;
  /** How the chat's composer names the project on its case study, when shorter. */
  shortName?: string;
  date: string;
  headline: string;
  description: string;
  caseHref?: string;
  siteHref?: string;
  mediaLabel: string;
  media: ProjectMedia;
  /** The still on the chat's link card for this project. */
  thumb: string;
};

export const MEDIA_WIDTH = 906;
export const MEDIA_HEIGHT = 612;

export const projects: Project[] = [
  {
    slug: "shifts",
    title: "Shifts Management",
    shortName: "Shifts",
    date: "July 2026 - Oct 2026",
    headline:
      "Designing a simple and modern shifts management application for small to large scale teams.",
    description:
      "Shifts is a team scheduling app that helps organizations plan and manage member shifts in one simple, organized calendar.",
    caseHref: "/shifts/",
    siteHref: "https://shifts-schedule-khaki.vercel.app/",
    thumb: "/images/home-shifts-demo-poster.webp",
    mediaLabel: "Read Shifts Management case study",
    media: {
      kind: "video",
      src: "/video/Shifts-Demo-Display.mov",
      poster: "/images/home-shifts-demo-poster.webp",
      label: "Shifts Management web app demo showcase",
    },
  },
  {
    slug: "rented",
    title: "Rented",
    date: "Nov 2024 - Feb 2025",
    headline: "Designing a peer-to-peer rental experience for urban renters",
    description:
      "Lead the UI design and developed a functioning prototype for a peer-to-peer rental app. I worked along a team of engineers / founders to bring their apps vision to life through Design, research, and prototyping.",
    caseHref: "/rented/rented/",
    thumb: "/images/home-rented-showcase.webp",
    mediaLabel: "Read Rented case study",
    media: { kind: "rented-showcase", fallbackSrc: "/images/home-rented-showcase.webp" },
  },
  {
    slug: "nmya",
    title: "National Muslim Youth Association",
    shortName: "NMYA",
    date: "Nov 2023 - Nov 2025",
    headline: "Redesigning a non-profit site to better serve Muslim youth.",
    description:
      "I led a redesign overhaul of the nonprofit association\u2019s website. I worked with stakeholders to better understand the longstanding issues, their goals for the website, and the problems they faced. I conducted user research through three to five focus groups with participants from different demographics, including age, roles, and knowledge levels. I used the feedback and research findings to redesign and develop the nonprofit\u2019s website while proposing a migration from WordPress to Webflow.",
    caseHref: "/national-muslim-youth-association/muslim-youth-website/case-study/",
    siteHref: "https://atfal-website.vercel.app/",
    thumb: "/images/home-nmya-showcase.webp",
    mediaLabel: "Read National Muslim Youth Association case study",
    media: {
      kind: "video",
      src: "/video/NMYA-Video-Display.mp4",
      poster: "/images/home-nmya-showcase.webp",
      label: "National Muslim Youth Association website showcase",
    },
  },
  {
    slug: "adsum",
    title: "Adsum NYC",
    shortName: "Adsum",
    date: "Nov 2025 - Present",
    headline: "Product design & Marketing for a Brooklyn-based brand.",
    description:
      "For a Brooklyn-based clothing brand serving 25K+ monthly active visitors, I designed a custom size filter that cut clicks to unavailable products by 35%.",
    caseHref: "/adsum/",
    siteHref: "https://adsumnyc.com/",
    thumb: "/images/Adsum-Filter-Size-Display.webp",
    mediaLabel: "Read Adsum NYC case study",
    media: {
      kind: "video",
      src: "/video/Adsum-OOFOS-Desktop.mp4",
      label: "Adsum NYC OOFOS campaign website showcase",
    },
  },
  {
    slug: "goodreads",
    title: "GoodReads Genre Onboarding Prototype",
    shortName: "GoodReads",
    date: "Personal Project",
    headline: "Prototyping a cleaner genre selection onboarding for GoodReads.",
    description:
      "Redesigned and prototyped a cleaner and updated genre selection onboarding page for GoodReads.",
    thumb: "/images/goodreads-genre-onboarding.webp",
    mediaLabel: "GoodReads genre onboarding prototype",
    media: {
      kind: "video",
      src: "/video/Goodreads-Genre-Selection.mov",
      poster: "/images/goodreads-genre-onboarding.webp",
      label:
        "GoodReads genre onboarding prototype showing circular genre categories on a mobile screen",
    },
  },
  {
    slug: "dpr",
    title: "DPR Studio",
    date: "June 2025 - Present",
    headline: "Redesigning and developing a custom Shopify site for a design studio.",
    description:
      "DPR Studio is a production studio based in California specializing in Garment Design, Brand Identity, Brand Strategy, Creative Direction, and Production Management. I worked with the founder of the studio to redesign and develop their Shopify website, owning the process end-to-end, from research, design, to shipped code.",
    siteHref: "https://dpr.studio/",
    thumb: "/images/home-dpr-showcase.webp",
    mediaLabel: "View DPR Studio website",
    media: {
      kind: "video",
      src: "/video/DPR-Studio-Updated.mov",
      poster: "/images/home-dpr-showcase.webp",
      label: "DPR Studio Shopify website showcase",
    },
  },
  {
    slug: "otrs",
    title: "On The Run Studio",
    date: "Mar 2021 - Aug 2026",
    headline: "Creating a brand and a Design Studio.",
    description:
      "What started as a visual reference account grew into a 5,000+ community of designers, studios, and brands — then a merch line, then a full design studio. Community insight now drives every client engagement.",
    caseHref: "/on-the-run-studio/on-the-run-studio/otrs-case-study/",
    siteHref: "https://on-the-run-studio-site.vercel.app/",
    thumb: "/images/OTRS-Mobile-UI.webp",
    mediaLabel: "Read On The Run Studio case study",
    media: {
      kind: "video",
      src: "/video/OTRS-Final-Display.mov",
      label: "On The Run Studio website showcase",
    },
  },
  {
    slug: "wcm",
    title: "WCM Connect App",
    shortName: "WCM Connect",
    date: "Personal Project",
    headline:
      "A self-initiated concept redesign of an existing patient app's onboarding, dashboard, and scheduling, based on public App Store reviews.",
    description:
      "WCM Connect App is a self-initiated concept redesign I did of an existing app on the app store. I researched the problems and issues real users were facing through reviews on the app store, online discussions, and feedback. I focused on redesigning and improving the onboarding, dashboard, and scheduling.",
    caseHref: "/wcm-connect/",
    thumb: "/images/home-wcm-showcase.webp?v=20260720-2144",
    mediaLabel: "Read WCM Connect App case study",
    media: {
      kind: "image",
      src: "/images/home-wcm-showcase.webp?v=20260720-2144",
      lazy: true,
    },
  },
  {
    slug: "claude-sidebar",
    title: "Claude Code Sidebar Redesign",
    shortName: "Claude Code Sidebar",
    date: "Personal Project",
    headline: "Redesigning the Claude Code sidebar.",
    description: "A more polished and aligned approach to the current sidebar in Claude Code.",
    thumb: "/images/claude-code-sidebar.webp",
    mediaLabel: "Claude Code sidebar redesign",
    media: {
      kind: "image",
      src: "/images/claude-code-sidebar.webp",
      alt: "Claude Code sidebar redesign showing search, new session, routines, skills, connectors, and project sessions",
      lazy: true,
    },
  },
];
