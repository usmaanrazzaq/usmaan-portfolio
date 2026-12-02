import AppShell from "@/components/AppShell";

/**
 * Every route but References shares the app shell. It lives in this layout,
 * not in each page, so it stays mounted as the visitor moves between pages:
 * only the work panel changes, and the chat keeps its thread until a reload.
 */
export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
