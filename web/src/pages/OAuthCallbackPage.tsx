import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";

export default function OAuthCallbackPage() {
  const { loginWithTokens } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const frag = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const access = frag.get("access_token");
    const refresh = frag.get("refresh_token");
    if (!access || !refresh) {
      navigate("/login?oauth_error=notokens", { replace: true });
      return;
    }
    // Clear the fragment so tokens don't linger in the address bar/history.
    window.history.replaceState(null, "", window.location.pathname);

    loginWithTokens({
      access_token: access,
      refresh_token: refresh,
      token_type: frag.get("token_type") ?? "Bearer",
      expires_in: Number(frag.get("expires_in") ?? 0),
    })
      .then(() => navigate("/", { replace: true }))
      .catch(() => setFailed(true));
  }, [loginWithTokens, navigate]);

  return (
    <div className="bg-muted/40 flex min-h-screen items-center justify-center px-4">
      <p className="text-muted-foreground text-sm" role="status">
        {failed ? t("oauth.failed") : t("oauth.signingIn")}
      </p>
    </div>
  );
}
