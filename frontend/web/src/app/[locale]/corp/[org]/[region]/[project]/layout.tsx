import { CorpShell } from "@/components/shell/CorpShell";
import { demoParams } from "@/lib/demoParams";

/** Static GitHub Pages export (P0-48): one set of pages per company, region and project in the snapshot. */
export function generateStaticParams() {
  return demoParams().corp;
}

export default function CorpLayout({ children }: { children: React.ReactNode }) {
  return <CorpShell>{children}</CorpShell>;
}
