import type { Metadata } from "next";
import ReferencesContent from "@/components/ReferencesContent";
import { LOCAL_REFERENCES } from "@/data/references";
import { getArenaReferences } from "@/lib/arena";
import { SHARE_OPEN_GRAPH, SHARE_TWITTER } from "@/lib/share";

// The References-only layout. Everything else — chrome, type, tokens — is
// shared with the homepage. Deliberately unlinked: no nav tab points here.
import "@/styles/paper-references.css";

const description =
  "References by Usmaan Razzaq — a selection of images used as design inspiration.";

export const metadata: Metadata = {
  title: "References | Usmaan Razzaq",
  description,
  alternates: { canonical: "/references/" },
  // Spread back in so link previews show the site icon, not a scraped image.
  openGraph: {
    ...SHARE_OPEN_GRAPH,
    url: "/references/",
    title: "References | Usmaan Razzaq",
    description,
  },
  twitter: {
    ...SHARE_TWITTER,
    title: "References | Usmaan Razzaq",
    description,
  },
};

export default async function References() {
  // All Are.na channels, newest connection first; the Paper images if Are.na
  // is unreachable.
  const arena = await getArenaReferences();
  const references = arena.length ? arena : LOCAL_REFERENCES;

  return (
    // Outside the app shell: References opens in its own tab, with no nav.
    <main
      className="paper-home paper-references mx-auto w-[min(1512px,100%)] px-gutter pt-7 pb-20 font-sans text-base leading-[1.55] to-md:px-5 to-md:pt-5 to-md:pb-16"
      aria-labelledby="references-title"
    >
      <ReferencesContent references={references} />
    </main>
  );
}
