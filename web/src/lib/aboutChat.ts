import { questionParts } from "@/lib/caseStudyChat";

/**
 * Answers about Usmaan himself, read from the About page as published: the
 * bio's paragraphs and the Experience list. Each part of a question gets its
 * own bubble ("Where did you study and where have you worked?" gets two), and
 * a general "tell me about your background" gets the short version of all of
 * it: who, schooling, and work.
 */

type Job = { company: string; dates: string; role: string };

type About = {
  /** The bio's opening paragraph, by sentence. */
  bio: string[];
  /** The paragraph naming the people who shaped him. */
  influences: string[];
  jobs: Job[];
};

function copy(node: Element | null | undefined) {
  return node?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

function sentences(text: string) {
  return text.split(/(?<=[.!?])\s+(?=[A-Z“"0-9])/).filter(Boolean);
}

/**
 * In chat Usmaan is a Product Designer, full stop. A second title the About
 * page pairs with it ("and Front-End Developer") is left out of what is
 * quoted, and so is a sentence about front-end work.
 */
function asProductDesigner(text: string) {
  return sentences(text.replace(/\s*(?:and|&)\s*(?:a\s+)?front[- ]?end developer\b/gi, ""))
    .filter((sentence) => !/\bfront[- ]?end\b/i.test(sentence));
}

function readAbout(root: Element): About {
  const [bio, influences] = Array.from(root.querySelectorAll(".paper-about__bio p")).map(
    (paragraph) => asProductDesigner(copy(paragraph)),
  );
  const jobs = Array.from(root.querySelectorAll(".paper-about__job")).map((job) => ({
    company: copy(job.querySelector(".paper-about__company")),
    dates: copy(job.querySelector(".paper-about__dates")),
    role: copy(job.querySelector(".paper-about__role")),
  }));
  return { bio: bio ?? [], influences: influences ?? [], jobs };
}

function pick(lines: string[], pattern: RegExp) {
  return lines.filter((line) => pattern.test(line)).join(" ");
}

function list(items: string[]) {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

const dateRange = (dates: string) => dates.replace(/\s+-\s+/, " – ");

function experience(jobs: Job[]) {
  if (!jobs.length) return "";
  const current = jobs.filter((job) => /present/i.test(job.dates));
  const past = jobs.filter((job) => !/present/i.test(job.dates));
  const now = current.map((job) => `${job.role} at ${job.company} (since ${job.dates.split(/\s+-\s+/)[0]})`);
  const before = past.map((job) => `${job.role} at ${job.company} (${dateRange(job.dates)})`);
  if (!now.length) return `I've worked as ${list(before)}.`;
  return before.length
    ? `I'm currently ${list(now)}. Before that: ${list(before)}.`
    : `I'm currently ${list(now)}.`;
}

function years(jobs: Job[]) {
  const starts = jobs
    .map((job) => ({ job, year: Number(job.dates.match(/\b(19|20)\d{2}\b/)?.[0]) }))
    .filter(({ year }) => year > 0)
    .sort((a, b) => a.year - b.year);
  const first = starts[0];
  if (!first) return "";
  const span = new Date().getFullYear() - first.year;
  return `I've been designing since ${first.year}, about ${span} years now, starting with ${first.job.company}.`;
}

/** Each kind of question, and how the About page answers it. */
const TOPICS: { pattern: RegExp; answer: (about: About) => string }[] = [
  {
    pattern: /\b(how long|how many years|years of experience|since when)\b/i,
    answer: (about) => years(about.jobs),
  },
  {
    pattern: /\b(educat\w*|school|stud(?:y|ied|ying)|college|degree|university|bfa|major|qualifications?|graduat\w*)\b/i,
    answer: (about) => pick(about.bio, /\b(studied|enrolled|college|degree)\b/i),
  },
  {
    pattern: /\b(experience|career|jobs?|companies|worked|work history|where (?:do|have|did) you work|positions?|resume|cv)\b/i,
    answer: (about) => experience(about.jobs),
  },
  {
    pattern: /\b(inspir\w*|influences?|influenced|heroes|idols|admire|shaped)\b/i,
    answer: (about) => about.influences.join(" "),
  },
  {
    pattern: /\b(philosoph\w*|believe|beliefs?|good design|values?|principles?|passionate|passion)\b/i,
    answer: (about) => pick(about.bio, /\b(passionate|at the core|believe)\b/i),
  },
  {
    pattern: /\b(skills?|learn\w*|craft)\b/i,
    answer: (about) => pick(about.bio, /\b(bridges design and code|passionate)\b/i),
  },
];

/** The short version: who he is, his schooling, and his work. */
function overview(about: About) {
  return [
    about.bio[0] ?? "",
    pick(about.bio, /\b(studied|enrolled)\b/i),
    experience(about.jobs),
  ].filter(Boolean);
}

/**
 * The About page's answer to a question, one bubble per part asked. `intent`
 * is the matcher's reading of it: "who" ("who are you", "what do you do")
 * gets the introduction, anything else unspecific gets the short version.
 */
export function aboutAnswer(root: Element, question: string, intent?: string): string[] {
  const about = readAbout(root);
  if (!about.bio.length) return [];

  const bubbles: string[] = [];
  for (const part of questionParts(question)) {
    for (const topic of TOPICS) {
      if (!topic.pattern.test(part)) continue;
      const bubble = topic.answer(about);
      if (bubble && !bubbles.includes(bubble)) bubbles.push(bubble);
      break;
    }
  }
  if (bubbles.length) return bubbles;

  if (intent === "who") return about.bio.slice(0, 2).length ? [about.bio.slice(0, 2).join(" ")] : [];
  return overview(about);
}
