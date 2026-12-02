import type { Project } from "@/data/projects";

/**
 * The chat answers from the site's own published pages: a case study, or the
 * About page. When the page is the one open in the shell's panel, its live
 * markup is read; any other page is fetched once (they are static, so this is
 * a cached HTML file) and parsed, never rendered or run.
 */
const pages = new Map<string, Promise<Document | null>>();

function samePath(a: string, b: string) {
  const trim = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path).toLowerCase();
  return trim(a) === trim(b);
}

export function readPage(href: string, selector: string): Promise<Element | null> {
  const live = document.querySelector(`#panel ${selector}`);
  if (live && samePath(window.location.pathname, href)) return Promise.resolve(live);

  let page = pages.get(href);
  if (!page) {
    page = fetch(href, { credentials: "same-origin" })
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .then((html) => new DOMParser().parseFromString(html, "text/html"))
      .catch(() => {
        // Let a later question try again.
        pages.delete(href);
        return null;
      });
    pages.set(href, page);
  }
  return page.then((doc) => doc?.querySelector(selector) ?? null);
}

/**
 * The article a project's questions are answered from: its case study, or,
 * for work without one (DPR Studio), the work card's own copy laid out the
 * way a case study is, so the same reader can answer from it.
 */
export function projectArticle(project: Project): Promise<Element | null> {
  if (project.caseHref) return readPage(project.caseHref, ".paper-cs");

  const article = document.createElement("article");
  article.className = "paper-cs";

  const meta = document.createElement("dl");
  meta.className = "paper-cs__meta";
  const row = document.createElement("div");
  const label = document.createElement("dt");
  label.textContent = "Duration";
  const value = document.createElement("dd");
  value.textContent = project.date;
  row.append(label, value);
  meta.append(row);

  const section = document.createElement("section");
  const heading = document.createElement("h2");
  heading.textContent = "Overview";
  const body = document.createElement("div");
  body.className = "paper-cs__body";
  for (const text of [project.headline, project.description]) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    body.append(paragraph);
  }
  section.append(heading, body);
  article.append(meta, section);
  return Promise.resolve(article);
}
