import { CorpShell } from "@/components/shell/CorpShell";

export default function CorpLayout({ children }: { children: React.ReactNode }) {
  return <CorpShell>{children}</CorpShell>;
}
