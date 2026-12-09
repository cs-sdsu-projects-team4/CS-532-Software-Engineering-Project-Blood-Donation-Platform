import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getOAuthProviders, googleLoginUrl } from "../lib/auth-api";
import { Button } from "@/components/ui/button";

/** Social sign-in buttons; renders nothing unless a provider is configured. */
export default function OAuthButtons() {
  const { t } = useTranslation();
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    getOAuthProviders()
      .then((p) => setGoogle(p.google))
      .catch(() => setGoogle(false));
  }, []);

  if (!google) return null;

  return (
    <div className="mb-4 space-y-3">
      <Button asChild variant="outline" className="w-full">
        <a href={googleLoginUrl()}>{t("oauth.google")}</a>
      </Button>
      <div className="text-muted-foreground flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" />
        {t("oauth.or")}
        <span className="bg-border h-px flex-1" />
      </div>
    </div>
  );
}
