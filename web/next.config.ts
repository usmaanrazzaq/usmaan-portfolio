import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The published URLs carry trailing slashes (/explorations/, /rented/rented/),
  // inherited from the static site this app replaced. Keep them so the links
  // already out in the world keep resolving.
  trailingSlash: true,

  // The repo root has its own package.json (a thin script shim), so the
  // workspace root has to be pinned to this app.
  turbopack: {
    root: path.resolve(import.meta.dirname),
  },

  // The old site published /projects, which became /playground and is
  // /explorations now. /rented never had a page of its own: the case study is
  // one level down, so the short URL (and /Rented) goes there.
  //
  // The other legacy URLs from the static site's vercel.json were case fixes
  // (/WCM-Connect, /Rented, ...). Those live in src/proxy.ts instead, because
  // Next matches a redirect `source` case-insensitively and such a rule would
  // match its own lowercase destination and loop.
  async redirects() {
    return [
      // Keep direct links to the five re-encoded videos working. The other
      // .mov files are still served in their original format.
      ...[
        "Adsum-OOFOS-Desktop",
        "Adsum-SS26-Vid",
        "NMYA-Colored-Vid",
        "NMYA-Video-Display",
        "OTRS-Desktop-Display",
      ].map((name) => ({
        source: `/video/${name}.mov`,
        destination: `/video/${name}.mp4`,
        permanent: true,
      })),
      { source: "/projects", destination: "/explorations/", permanent: true },
      { source: "/playground", destination: "/explorations/", permanent: true },
      { source: "/rented", destination: "/rented/rented/", permanent: true },
    ];
  },

  experimental: {
    // This repo lives on an exFAT volume, which cannot store extended
    // attributes, so macOS writes an AppleDouble "._name" sidecar beside every
    // file. Turbopack's dev cache parses its own filenames as integers
    // (00000001.sst), chokes on "._00000001", and dies on startup with
    // "Failed to open database ... invalid digit found in string".
    // Safe to re-enable on APFS or Linux, where no sidecars are created.
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;
