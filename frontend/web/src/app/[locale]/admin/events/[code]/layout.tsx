import { demoParams } from "@/lib/demoParams";

/** Static GitHub Pages export (P0-48): one page per sample event. */
export function generateStaticParams() {
  return demoParams().events.map(({ code }) => ({ code }));
}

export default function EventLayout({ children }: { children: React.ReactNode }) {
  return children;
}
