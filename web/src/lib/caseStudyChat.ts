import { words } from "@/lib/chatMatcher";

const metadataQuestions: Record<string, RegExp> = {
  Role: /\b(role|responsibilit(?:y|ies)|your contribution)\b/i,
  Duration: /\b(duration|timeline|when did you (?:start|begin|finish|wrap up)|start date|how long.*(?:take|last|work on)|how long was (?:it|the project)|when (?:did (?:it|the project) (?:start|end)|was (?:it|this|the project) (?:built|designed|completed))|time frame|dates)\b/i,
  Scope: /\b(scope|deliverables)\b/i,
  Collaborators: /\b(collaborat\w*|teammates?|who (?:else |did you |was |were )*(?:work|involved|on the team)|work(?:ed)? (?:alongside|with whom)|team members)\b/i,
  Tools: /\b(tools?|stack|what did you use to (?:build|design)|software (?:did|was|used)|technologies)\b/i,
  Platform: /\b(hosted|hosting|platform)\b/i,
};

/** [what the question says, which section headings answer it, the topic as said in a sentence] */
const sectionHints: [RegExp, RegExp, string][] = [
  [/\b(results?|outcomes?|impact|metrics?|numbers?|success|lessons?|learn(?:ed|t)?)\b/i, /outcome/i, "the outcome"],
  [/\b(research|interviews?|usability|participants?|tested|testing|process|methods?)\b/i, /research/i, "the research"],
  [/\b(challenges?|problems?|pain points?|hardest)\b/i, /problem|research/i, "the problem"],
  // How it was solved: the decisions and solutions sections, or, in a study
  // without them, the sections that show the work itself (Components, Landing
  // Pages, Design Studio...), which is any but the standard four.
  [
    /\b(decisions?|solutions?|solv(?:e|ed|ing)|approach|tradeoffs?|trade-offs?)\b/i,
    /decisions|solutions|^(?!.*(?:overview|outcome|problem|research)).+/i,
    "how I solved it",
  ],
  [/\b(overview|summary|summarize|target (?:users?|audience)|designed for|what (?:is|was) (?:it|this|the project|this project) about|walk me through)\b/i, /overview/i, "an overview"],
];

const stopWords = new Set(words(
  "a an the who what which when why where how much many was were is are for from of on in at to or and " +
  "about more here this that these it its your you did do does can could would i me my tell give please " +
  "case study project app work use used using design designed",
));

function terms(text: string) {
  return words(text).filter(word => word.length > 1 && !stopWords.has(word))
    .map(word => word.length > 4 ? word.replace(/s$/, "") : word);
}

function copy(node: Element | null) {
  return node?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

/** "Figma, Shopify, Cursor" reads as "Figma, Shopify, and Cursor". */
function spokenList(value: string) {
  const items = value.split(/\s*,\s*/).filter(Boolean);
  if (items.length < 2) return value;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/**
 * A metadata field said the way Usmaan would say it in chat, falling back to
 * "Label: value" when the value does not fit the sentence. `subject` names the
 * work when the chat is not on its page: "Rented ran from Nov 2024 to Feb
 * 2025" rather than "It ran...".
 */
function spokenField(label: string, value: string, subject?: string) {
  // "For On The Run Studio," rather than "On On The Run Studio,".
  const on = subject ? `${/^on\b/i.test(subject) ? "For" : "On"} ${subject}, ` : "";
  const it = subject ?? "It";
  switch (label) {
    case "Role":
      return `${on}I was the ${spokenList(value)}.`;
    case "Duration": {
      if (/^personal project$/i.test(value)) return `${it} was a personal project, so it didn't run to fixed dates.`;
      const [from, to] = value.split(/\s+[-–]\s+/);
      if (!to) return `${on}Timeline: ${value}.`;
      if (/^present$/i.test(to)) return `I've been working on ${subject ?? "it"} since ${from}.`;
      return `${it} ran from ${from} to ${to}.`;
    }
    case "Scope": {
      // In chat he is a Product Designer only, so front-end work is not named.
      const scope = value.split(/\s*,\s*/).filter((item) => !/\bfront[- ]?end\b/i.test(item));
      if (!scope.length) return `${on}${subject ? "it" : "It"} was a product design project.`;
      return `${on}${subject ? "the" : "The"} scope covered ${spokenList(scope.join(", "))}.`;
    }
    case "Collaborators": {
      if (/^(?:independent|solo|none)$/i.test(value)) return `I worked on ${subject ?? "it"} independently.`;
      const people = value.split(/\s*,\s*/).map(person => person.toLowerCase());
      const named = people.length === 1 && !/s$/.test(people[0]) ? `the ${people[0]}` : spokenList(people.join(", "));
      return `${on}I worked with ${named}.`;
    }
    case "Tools":
      return `${on}I used ${spokenList(value)}.`;
    case "Platform":
      return `${it} is hosted on ${value}.`;
    default:
      return `${label}: ${value}.`;
  }
}

/**
 * The parts of a question that each want their own answer: "What was your role
 * and the tools you used?" asks two things. Parts that carry no topic of their
 * own ("and what about") are dropped.
 */
export function questionParts(question: string) {
  return question
    .split(/\s*(?:[?;,]|\band also\b|\bas well as\b|\balong with\b|\balso\b|\bplus\b|\band\b|&)\s*/i)
    .map(part => part.trim())
    .filter(Boolean);
}

/** The published metadata fields a question (or part of one) asks for, in the order asked. */
function askedFields(question: string) {
  return Object.entries(metadataQuestions)
    .map(([label, pattern]) => ({ label, at: question.search(pattern) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ label }) => label);
}

const UNLISTED: Record<string, string> = {
  Role: "my role",
  Duration: "the dates",
  Scope: "the scope",
  Collaborators: "who I worked with",
  Tools: "the tools",
  Platform: "the platform",
};

function fieldAnswer(article: Element, label: string, projectName: string, subject?: string) {
  const field = Array.from(article.querySelectorAll(".paper-cs__meta dt"))
    .find(node => copy(node) === label);
  if (field) return spokenField(label, copy(field.nextElementSibling), subject);
  return `I don't list ${UNLISTED[label] ?? label.toLowerCase()} for ${projectName}.`;
}

/**
 * Whether a question asks after a detail of a piece of work (its role, tools,
 * dates, research, outcome...) rather than for the work as a whole. "Tell me
 * about Rented" does not; "What tools did you use on Rented?" does.
 */
export function asksCaseDetail(question: string) {
  return askedFields(question).length > 0 || sectionHints.some(([pattern]) => pattern.test(question));
}

/**
 * What to say when a question names a topic the write-up has no copy for:
 * point at the section that shows it, if the page has one (Shifts shows its
 * solution as component demos, not prose), or say plainly that it isn't there.
 */
function missingTopic(article: Element, question: string, projectName: string) {
  const hint = sectionHints.find(([pattern]) => pattern.test(question));
  if (!hint) return null;
  const [, headings, topic] = hint;
  const section = Array.from(article.querySelectorAll("section h2, section h3"))
    .map(node => copy(node))
    .find(heading => headings.test(heading));
  return section
    ? `I show ${topic} in the ${section} section of the page rather than writing it up.`
    : `I don't go into ${topic} in the ${projectName} case study.`;
}

/**
 * The article's sentences that best answer a question, best first: the lead
 * sentence (with the next one when it supplies context), then the rest of its
 * paragraph for a "tell me more". Empty when nothing in the copy relates.
 */
function passageAnswer(article: Element, question: string, projectName: string): string[] {
  const projectTerms = new Set(terms(projectName));
  const query = new Set(terms(question).filter(word => !projectTerms.has(word)));
  const hint = sectionHints.find(([pattern]) => pattern.test(question))?.[1];
  if (!hint && query.size === 0) return [];
  let bestScore = 0;
  let answer: string[] = [];

  for (const paragraph of article.querySelectorAll(".paper-cs__body p, .paper-cs__findings p")) {
    const section = paragraph.closest("section");
    const heading = copy(section?.querySelector("h2, h3") ?? null);
    const rowLabel = paragraph.parentElement?.querySelector(".research-findings__label");
    const labels = new Set(terms(heading + " " + copy(rowLabel ?? null)));
    const sentences = copy(paragraph).split(/(?<=[.!?])\s+(?=[A-Z“"0-9])/);
    for (const [index, sentence] of sentences.entries()) {
      const body = new Set(terms(sentence));
      let score = hint?.test(heading) ? 3 : 0;
      for (const term of query) {
        if (labels.has(term)) score += 4;
        if (!labels.has(term) && body.has(term)) score += 2;
      }
      if (score <= bestScore) continue;
      bestScore = score;
      // Keep the next sentence when it supplies context, and leave longer
      // passages available for a "tell me more" follow-up.
      const first = [sentence];
      if (sentences[index + 1] && sentence.length + sentences[index + 1].length < 440) {
        first.push(sentences[index + 1]);
      }
      answer = [first.join(" "), ...sentences.slice(index + first.length), ...sentences.slice(0, index)];
    }
  }
  return answer;
}

export type CaseStudyAnswer = {
  /** One bubble per part of the question, in the order it was asked. */
  bubbles: string[];
  /** What is left of the passages quoted, for a "tell me more". */
  more: string[];
};

/**
 * Read only the selected article's published metadata and editorial copy.
 *
 * A question can ask several things at once ("your role and the tools you
 * used", "the research, and what you learned"), so it is answered part by
 * part: each part gets a bubble of its own, from the metadata when it names a
 * field and from the best passage otherwise. A part about a topic the
 * write-up has no copy for says so (or where on the page it is shown) rather
 * than guessing, and two parts that land on the same answer give it once. When the question does not split, it is answered as a whole.
 */
export function caseStudyAnswer(
  article: Element,
  question: string,
  projectName: string,
  /** Set when the work is not the page being read, so the reply says which. */
  subject?: string,
): CaseStudyAnswer {
  const bubbles: string[] = [];
  const more: string[] = [];
  const add = (bubble: string, rest: string[] = []) => {
    if (bubbles.includes(bubble)) return;
    bubbles.push(bubble);
    more.push(...rest.filter(sentence => !more.includes(sentence)));
  };

  for (const part of questionParts(question)) {
    const fields = askedFields(part);
    if (fields.length) {
      // Away from the work's page, the first answer says which work it is
      // about; the ones after it follow on from it.
      for (const label of fields) add(fieldAnswer(article, label, projectName, bubbles.length ? undefined : subject));
      continue;
    }
    const [lead, ...rest] = passageAnswer(article, part, projectName);
    if (lead) add(lead, rest);
    else {
      const note = missingTopic(article, part, projectName);
      if (note) add(note);
    }
  }

  if (!bubbles.length) {
    const [lead, ...rest] = passageAnswer(article, question, projectName);
    if (lead) add(lead, rest);
  }
  // A quoted passage can repeat what another bubble already said.
  return { bubbles, more: more.filter(sentence => !bubbles.some(bubble => bubble.includes(sentence))) };
}
