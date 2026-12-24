import { getTranslations } from "next-intl/server";
import { STATIC_DEMO } from "@/lib/demo";

const CODE_URL = "https://github.com/lumos0107/danang-netzero-hackathon/tree/application#run-the-full-platform";

/** Top strip of the static GitHub Pages copy (P0-48): sample data snapshot, read-only, no recordings. */
export async function DemoBanner({ locale }: { locale: string }) {
  if (!STATIC_DEMO) return null;
  const t = await getTranslations({ locale, namespace: "demo" });
  // set by scripts/build-pages.mjs from demo/snapshot.json
  const taken = process.env.NEXT_PUBLIC_DEMO_TAKEN;
  return (
    <div role="note" className="bg-amber-soft px-4 py-2 text-center text-caption text-amber-ink">
      {taken ? t("banner", { date: new Date(taken) }) : t("bannerNoDate")}{" "}
      <a href={CODE_URL} target="_blank" rel="noopener" className="font-semibold underline">
        {t("run")}
      </a>
    </div>
  );
}
