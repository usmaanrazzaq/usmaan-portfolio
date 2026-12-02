import type { Metadata } from "next";
import ContactView from "@/components/ContactView";

export const metadata: Metadata = {
  title: "Contact | Usmaan Razzaq",
};

/** The contact form in the app shell's work panel. */
export default function Contact() {
  return (
    <section className="h-full" aria-labelledby="contact-title">
      <ContactView headingId="contact-title" />
    </section>
  );
}
