import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { MEDIA_HEIGHT, MEDIA_WIDTH, type Project } from "@/data/projects";

function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 21.6 21.6" aria-hidden="true">
      <path
        d="M15.302 6.3L6.302 15.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.102 6.3L15.302 6.3V13.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function projectHref(project: Project) {
  return project.caseHref ?? project.siteHref;
}

function isExternalHref(href: string) {
  return /^https?:\/\//.test(href);
}

function ProjectLink({
  href,
  className,
  ariaLabel,
  children,
  ...rest
}: {
  href: string;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "aria-label" | "children">) {
  // Outside sites open in a new tab; case studies open in the shell's panel,
  // client-side, so the chat beside it stays as it is.
  if (isExternalHref(href)) {
    return (
      <a
        className={className}
        href={href}
        aria-label={ariaLabel}
        target="_blank"
        rel="noopener noreferrer"
        {...rest}
      >
        {children}
      </a>
    );
  }

  return (
    <Link className={className} href={href} aria-label={ariaLabel} {...rest}>
      {children}
    </Link>
  );
}

function CaseMedia({ project }: { project: Project }) {
  const { media, mediaLabel } = project;
  const href = projectHref(project);

  if (media.kind === "rented-showcase") {
    const image = (
      <>
        {/* Replaced in place by the Rented prototype once its script mounts. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={media.fallbackSrc}
          width={MEDIA_WIDTH}
          height={MEDIA_HEIGHT}
          alt=""
          role="presentation"
          data-rp-fallback
        />
      </>
    );

    if (!href) {
      return <div className="paper-home__case-media">{image}</div>;
    }

    return (
      <ProjectLink
        className="paper-home__case-media"
        href={href}
        ariaLabel={mediaLabel}
        data-rp-embed="showcase"
      >
        {image}
      </ProjectLink>
    );
  }

  if (media.kind === "video") {
    const video = (
      <span className="paper-home__case-stage">
        <video
          src={media.src}
          width={MEDIA_WIDTH}
          height={MEDIA_HEIGHT}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={media.poster}
          aria-label={media.label}
        />
      </span>
    );

    if (!href) {
      return <div className="paper-home__case-media">{video}</div>;
    }

    return (
      <ProjectLink className="paper-home__case-media" href={href} ariaLabel={mediaLabel}>
        {video}
      </ProjectLink>
    );
  }

  const image = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={media.src}
        width={MEDIA_WIDTH}
        height={MEDIA_HEIGHT}
        alt={media.alt ?? ""}
        role={media.alt ? undefined : "presentation"}
        loading={media.lazy ? "lazy" : undefined}
      />
    </>
  );

  if (!href) {
    return <div className="paper-home__case-media">{image}</div>;
  }

  return (
    <ProjectLink className="paper-home__case-media" href={href} ariaLabel={mediaLabel}>
      {image}
    </ProjectLink>
  );
}

function TitleLink({ href, children }: { href?: string; children: ReactNode }) {
  if (!href) return children;
  return (
    <ProjectLink className="text-inherit no-underline" href={href}>
      {children}
    </ProjectLink>
  );
}

/** The terminal theme's prompt chevron, which leads each button there. */
function PromptIcon() {
  return (
    <svg
      className="paper-home__cta-prompt"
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
  );
}

/**
 * One project in the work panel, from the "Main - Homepage" frames: the
 * display on top, then the title and dates, the headline, the description,
 * and the buttons.
 */
export default function CaseCard({ project }: { project: Project }) {
  const href = projectHref(project);

  return (
    <article
      id={`work-${project.slug}`}
      className="paper-home__case flex flex-col gap-2.5 to-shell:gap-[15px]"
      data-work={project.slug}
    >
      <CaseMedia project={project} />

      <div className="flex w-full flex-col items-start gap-2.5 px-[5px]">
        <div className="flex w-full items-baseline justify-between gap-4">
          <h2 className="text-ink min-w-0 text-lg leading-[1.4] font-medium to-shell:text-base">
            <TitleLink href={href}>{project.title}</TitleLink>
          </h2>
          <p className="text-muted shrink-0 text-sm leading-[1.4] font-normal whitespace-nowrap to-shell:text-xs">
            {project.date}
          </p>
        </div>

        <h3 className="text-ink text-base leading-[1.4] font-medium to-shell:text-sm">
          <TitleLink href={href}>{project.headline}</TitleLink>
        </h3>

        <p className="text-ink max-w-full text-sm leading-[1.55] font-normal to-shell:text-xs">
          {project.description}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {project.caseHref && (
            <Link className="paper-home__cta" href={project.caseHref}>
              <PromptIcon />
              Read Case Study
              <ArrowIcon />
            </Link>
          )}
          {project.siteHref && (
            <a
              className="paper-home__cta"
              href={project.siteHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <PromptIcon />
              View Website
              <ArrowIcon />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
