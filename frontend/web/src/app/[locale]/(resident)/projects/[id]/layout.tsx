import { demoParams } from "@/lib/demoParams";

/** Static GitHub Pages export (P0-48): one page per sample project. */
export function generateStaticParams() {
  return demoParams().projects.map(({ id }) => ({ id }));
}

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return children;
}
