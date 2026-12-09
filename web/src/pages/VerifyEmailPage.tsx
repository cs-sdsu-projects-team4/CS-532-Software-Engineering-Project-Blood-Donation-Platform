import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

import { verifyEmail } from "../lib/auth-api";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type State = "verifying" | "success" | "error";

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { t } = useTranslation();
  const [state, setState] = useState<State>("verifying");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // guard StrictMode double-invoke (token is single-use)
    ran.current = true;
    if (!token) {
      setState("error");
      return;
    }
    verifyEmail(token)
      .then(() => setState("success"))
      .catch(() => setState("error"));
  }, [token]);

  return (
    <div className="bg-muted/40 flex min-h-screen flex-col px-4">
      <div className="flex justify-end gap-1 py-4">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
      <div className="flex flex-1 items-start justify-center pb-16">
        <Card className="w-full max-w-sm">
          <CardHeader className="items-center text-center">
            {state === "success" && (
              <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
            )}
            {state === "error" && (
              <XCircle className="text-destructive mx-auto size-10" />
            )}
            <CardTitle className="text-xl">
              {state === "verifying" && t("verify.verifying")}
              {state === "success" && t("verify.successTitle")}
              {state === "error" && t("verify.errorTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            {state === "verifying" && (
              <p className="text-muted-foreground text-sm" role="status">
                {t("common.loading")}
              </p>
            )}
            {state === "success" && (
              <>
                <p className="text-sm">{t("verify.successBody")}</p>
                <Button asChild className="w-full">
                  <Link to="/login">{t("verify.toLogin")}</Link>
                </Button>
              </>
            )}
            {state === "error" && (
              <>
                <p className="text-sm">{t("verify.errorBody")}</p>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/login">{t("verify.toLogin")}</Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
