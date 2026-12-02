"use client";

import { useId, useState, type FormEvent } from "react";

/** Public Web3Forms key, same one the static site ships in its markup. */
const ACCESS_KEY = "dc134a61-3136-4985-a5f9-c0f336201417";
const SUBJECT = "New contact from your portfolio";

type Status = { message: string; type: "error" | "success" } | null;

function Chevron() {
  return (
    <svg
      className="contact-view__prompt"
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
 * The contact form, from the "Contact" frames: the pitch, then name, email and
 * message fields and a submit button, sent through Web3Forms. Desktop shows it
 * in the app shell's panel (/contact/); phones open it in a sheet. The
 * terminal theme turns the fields into prompt lines and the button into a
 * "Send" link (contact-view.css).
 */
export default function ContactView({ headingId }: { headingId?: string }) {
  const id = useId();
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    if (data.get("botcheck")) return;

    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    if (!name || !email || !message) {
      setStatus({ message: "Please fill out all fields.", type: "error" });
      return;
    }

    setStatus(null);
    setIsSending(true);

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: SUBJECT,
          name,
          email,
          message,
          from_name: name,
        }),
      });

      const result = await response.json();
      if (!response.ok || result?.success === false) {
        throw new Error(result?.message || "Something went wrong.");
      }

      form.reset();
      setStatus({ message: "Thanks — I'll get back to you soon.", type: "success" });
    } catch (error) {
      setStatus({
        message: error instanceof Error ? error.message : "Unable to send. Please try again.",
        type: "error",
      });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="contact-view">
      <div className="contact-view__intro">
        <h1 id={headingId} className="contact-view__title">
          Have a project in mind? Lets work together.
        </h1>
        <p className="contact-view__lede">
          Helping startups and businesses design, build, and refine digital experiences through
          product design, web development, and consulting
        </p>
      </div>

      <form className="contact-view__form" noValidate onSubmit={onSubmit}>
        <input
          type="checkbox"
          name="botcheck"
          className="contact-view__honeypot"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />

        <label className="contact-view__field">
          <Chevron />
          <span className="sr-only">Full name</span>
          <input
            id={`${id}-name`}
            type="text"
            name="name"
            placeholder="Full name"
            autoComplete="name"
            required
          />
        </label>

        <label className="contact-view__field">
          <Chevron />
          <span className="sr-only">Email</span>
          <input
            id={`${id}-email`}
            type="email"
            name="email"
            placeholder="Email"
            autoComplete="email"
            required
          />
        </label>

        <label className="contact-view__field contact-view__field--message">
          <Chevron />
          <span className="sr-only">Message</span>
          <textarea id={`${id}-message`} name="message" placeholder="Message" required />
        </label>

        <button type="submit" className="contact-view__submit" disabled={isSending}>
          <span className="contact-view__submit-label">{isSending ? "Sending…" : "Submit"}</span>
          <span className="contact-view__send-label">{isSending ? "Sending…" : "Send"}</span>
          <svg
            className="contact-view__send-arrow"
            width="16"
            height="16"
            viewBox="0 0 21.6 21.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15.302 6.3L6.302 15.3" />
            <path d="M8.102 6.3L15.302 6.3V13.5" />
          </svg>
        </button>

        <p
          className={`contact-view__status${status ? ` is-${status.type}` : ""}`}
          role="status"
          aria-live="polite"
          hidden={!status}
        >
          {status?.message ?? ""}
        </p>
      </form>
    </div>
  );
}
