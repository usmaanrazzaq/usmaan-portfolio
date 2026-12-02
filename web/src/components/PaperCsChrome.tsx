"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { ReactNode, Ref } from "react";

/**
 * The frame every paper case study shares inside the app shell's work panel:
 * the `paper-cs-route` body class the copied CSS keys off, and the Back pill
 * (a close mark at the panel's right edge in the terminal theme). Lightboxes
 * stay with the individual case study, since Rented enlarges charts and WCM
 * enlarges images.
 */
export default function PaperCsChrome({
  className,
  ref,
  children,
}: {
  className?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  useEffect(() => {
    document.body.classList.add("paper-cs-route");
    return () => document.body.classList.remove("paper-cs-route");
  }, []);

  return (
    <article className={className ? `paper-cs ${className}` : "paper-cs"} ref={ref}>
      <Link className="paper-cs__back" href="/">
        <svg
          className="paper-cs__back-chevron"
          width="18"
          height="18"
          viewBox="0 0 21.6 21.6"
          aria-hidden="true"
        >
          <path
            d="M12.6 16.2L7.2 10.8 12.6 5.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg
          className="paper-cs__back-close"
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
        <span className="paper-cs__back-label">Back</span>
      </Link>

      {children}
    </article>
  );
}
