import { words } from "@/lib/chatMatcher";

const metadataQuestions: Record<string, RegExp> = {
  Role: /\b(role|responsibilit(?:y|ies)|your contribution)\b/i,
  Duration: /\b(duration|timeline|how long.*(?:take|last|work on)|how long was (?:it|the project)|when (?:did (?:it|the project) (?:start|end)|was (?:it|this|the project) (?:built|designed|completed))|time frame|dates)\b/i,
  Scope: /\b(scope|deliverables)\b/i,
  Collaborators: /\b(collaborat\w*|teammates?|who (?:else |did you |was |were )*(?:work|involved|on the team)|work(?:ed)? (?:alongside|with whom)|team members)\b/i,
  Tools: /\b(tools?|stack|what did you use to (?:build|design)|software (?:did|was|used)|technologies)\b/i,
  Platform: /\b(hosted|hosting|platform)\b/i,
};

const sectionHints: [RegExp, RegExp][] = [
  [/\b(results?|outcomes?|impact|metrics?|numbers?|success|lessons?|learn(?:ed|t)?)\b/i, /outcome/i],
  [/\b(research|interviews?|usability|participants?|tested|testing|process|methods?)\b/i, /research/i],
  [/\b(challenges?|problems?|pain points?|hardest)\b/i, /problem|research/i],
  [/\b(decisions?|solutions?|tradeoffs?|trade-offs?)\b/i, /decisions|solutions/i],
  [/\b(overview|summary|summarize|target (?:users?|audience)|designed for|what (?:is|was) (?:it|this|the project|this project) about|walk me through)\b/i, /overview/i],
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

/** Read only the selected article's published metadata and editorial copy. */
export function caseStudyAnswer(article: Element, question: string, projectName: string): string[] {
  for (const [label, pattern] of Object.entries(metadataQuestions)) {
    if (!pattern.test(question)) continue;
    const field = Array.from(article.querySelectorAll(".paper-cs__meta dt"))
      .find(node => copy(node) === label);
    if (field) return [label + ": " + copy(field.nextElementSibling)];
    return [`The ${projectName} case study doesn't list ${label.toLowerCase()}.`];
  }

  const projectTerms = new Set(terms(projectName));
  const query = new Set(terms(question).filter(word => !projectTerms.has(word)));
  const hint = sectionHints.find(([pattern]) => pattern.test(question))?.[1];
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
