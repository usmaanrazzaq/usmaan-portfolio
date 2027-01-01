import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { SHARE_OPEN_GRAPH, SHARE_TWITTER } from "@/lib/share";
import { SPLIT_INIT_SCRIPT } from "@/lib/shellLayout";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const description =
  "Portfolio of Usmaan Razzaq — Product Designer based in Queens, NY. Designing digital experiences that feel effortless.";

export const metadata: Metadata = {
  metadataBase: new URL("https://usmaanrazzaq.design"),
  title: "Usmaan Razzaq — Product Designer",
  description,
  openGraph: {
    ...SHARE_OPEN_GRAPH,
    url: "https://usmaanrazzaq.design/",
    title: "Usmaan Razzaq — Product Designer",
    description,
  },
  twitter: {
    ...SHARE_TWITTER,
    title: "Usmaan Razzaq — Product Designer",
    description,
  },
  icons: {
    icon: [{ url: "/Favicon.png", sizes: "48x48" }],
    apple: [{ url: "/iOS Icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  // The blocking theme script rewrites this before first paint when the
  // visitor's stored preference is dark.
  themeColor: "#ffffff",
  // iOS Safari zooms into any field set under 16px when it takes focus, and
  // the chat's are 15px (12px in Terminal). Capping the scale stops that;
  // iOS still lets visitors pinch to zoom.
  maximumScale: 1,
  // Lets fixed elements run under iOS 26 Safari's floating toolbar, so the
  // docked composer's glass covers the page there (app-shell.css). Insets
  // keep the controls themselves clear of it.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SPLIT_INIT_SCRIPT }} />
        {/* A plain link, not a CSS import, so the Rented widget's HTML, JS, and
            CSS stay one unit synced from the static site. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/shared/rented-prototype.css" />
      </head>
      <body className="bg-page text-ink min-h-screen font-sans text-base leading-[1.55]">
        {children}

        {/* The Rented prototype is shared with the static case study, so it stays
            a plain script that mounts itself into every [data-rp-embed] — the
            homepage showcase and the case study's full, interactive variant. */}
        <Script src="/shared/rented-prototype.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
