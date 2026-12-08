import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";
import ConfirmDialog from "../components/ConfirmDialog";
import {
  changePassword,
  deleteAccount,
  updateAccount,
} from "../lib/account-api";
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

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // --- profile ---
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // --- password ---
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      await updateAccount({ full_name: fullName.trim(), email: email.trim(), phone: phone.trim() });
      await refreshUser();
      setProfileMsg(t("settings.profileSaved"));
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg(null);
    setPwErr(null);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw("");
      setNewPw("");
      setPwMsg(t("settings.passwordSaved"));
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <section className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("settings.title")}
      </h1>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.profile")}</CardTitle>
          <CardDescription>{t("settings.profileHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            {profileMsg && (
              <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                {profileMsg}
              </p>
            )}
            {profileErr && (
              <p role="alert" className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm">
                {profileErr}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="fullName">{t("settings.fullName")}</Label>
              <Input
                id="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{t("settings.email")}</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">
                {t("settings.phone")}{" "}
                <span className="text-muted-foreground font-normal">
                  {t("settings.optional")}
                </span>
              </Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? t("settings.saving") : t("settings.save")}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.password")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={savePassword} className="space-y-4">
            {pwMsg && (
              <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                {pwMsg}
              </p>
            )}
            {pwErr && (
              <p role="alert" className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm">
                {pwErr}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="currentPw">{t("settings.currentPassword")}</Label>
              <PasswordInput
                id="currentPw"
                autoComplete="current-password"
                required
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPw">{t("settings.newPassword")}</Label>
              <PasswordInput
                id="newPw"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={savingPw}>
              {savingPw ? t("settings.saving") : t("settings.changePassword")}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">
            {t("settings.dangerZone")}
          </CardTitle>
          <CardDescription>{t("settings.deleteHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ConfirmDialog
            trigger={
              <Button variant="destructive">{t("settings.deleteAccount")}</Button>
            }
            title={t("settings.deleteTitle")}
            description={t("settings.deleteBody")}
            confirmLabel={t("settings.deleteAccount")}
            destructive
            onConfirm={async () => {
              await deleteAccount();
              logout();
              navigate("/login", { replace: true });
            }}
          />
        </CardContent>
      </Card>
    </section>
  );
}
