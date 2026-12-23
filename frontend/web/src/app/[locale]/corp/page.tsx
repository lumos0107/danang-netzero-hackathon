"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useScopes } from "@/components/shell/CorpShell";
import { ButtonLink, ErrorBox, Loading } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";

/** Developer entry: open the first organisation the signed-in person belongs to. */
export default function CorpIndex() {
  const t = useTranslations("common");
  const router = useRouter();
  const { data, error } = useScopes();
  useEffect(() => {
    const org = data?.organisations[0];
    if (org) router.replace(`/corp/${org.id}/all/all`);
  }, [data, router]);
  return (
    <div className="mx-auto max-w-[480px] p-10">
      {error ? (
        <>
          <ErrorBox code={error.code} />
          <ButtonLink href="/signin" className="mt-4">
            {t("signIn")}
          </ButtonLink>
        </>
      ) : (
        <Loading />
      )}
    </div>
  );
}
