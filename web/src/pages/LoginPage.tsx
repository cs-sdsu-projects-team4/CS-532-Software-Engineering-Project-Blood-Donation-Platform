import { useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Droplet } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";
import { ApiError } from "../lib/api";
import { resendVerification } from "../lib/auth-api";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import OAuthButtons from "@/components/OAuthButtons";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export default function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    searchParams.get("oauth_error") ? t("oauth.error") : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [resent, setResent] = useState(false);

  // Where to land after login: the page the user was sent here from, or home.
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  // Already signed in — skip the form.
  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNeedsVerify(false);
    setResent(false);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "email_not_verified") {
        setNeedsVerify(true);
      } else {
        setError(err instanceof Error ? err.message : "Unable to sign in");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    try {
      await resendVerification(email);
    } finally {
      setResent(true);
    }
  }

  return (
    <div className="bg-muted/40 flex min-h-screen flex-col px-4">
      <div className="flex justify-end gap-1 py-4">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
      <div className="flex flex-1 items-center justify-center pb-16">
        <Card className="w-full max-w-sm">
          <CardHeader className="items-center text-center">
            <div className="bg-primary/10 text-primary mx-auto flex size-12 items-center justify-center rounded-full">
              <Droplet className="size-6 fill-current" />
            </div>
            <CardTitle className="text-xl">{t("login.title")}</CardTitle>
            <CardDescription>{t("login.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <OAuthButtons />
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <p
                  role="alert"
                  className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm"
                >
                  {error}
                </p>
              )}

              {needsVerify && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <p>{t("login.verifyNeeded")}</p>
                  {resent ? (
                    <p className="mt-1 font-medium">{t("login.resent")}</p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResend}
                      className="mt-1 font-medium underline hover:no-underline"
                    >
                      {t("login.resend")}
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">{t("login.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t("login.password")}</Label>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? t("login.submitting") : t("login.submit")}
              </Button>

              <p className="text-center text-sm">
                <Link
                  to="/forgot-password"
                  className="text-primary hover:underline"
                >
                  {t("login.forgot")}
                </Link>
              </p>

              <p className="text-muted-foreground text-center text-sm">
                {t("login.registerPrompt")}{" "}
                <Link to="/register" className="text-primary hover:underline">
                  {t("login.registerLink")}
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
