import { ResidentShell } from "@/components/shell/ResidentShell";

export default function ResidentLayout({ children }: { children: React.ReactNode }) {
  return <ResidentShell>{children}</ResidentShell>;
}
