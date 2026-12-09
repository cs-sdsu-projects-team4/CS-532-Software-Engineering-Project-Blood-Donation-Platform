import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { Droplet } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import LocationPicker from "@/components/LocationPicker";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BLOOD_TYPES } from "../types/request";
import type { RegisterDonorInput } from "../types/auth";

export default function RegisterPage() {
  const { status, register } = useAuth();
  const { t } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [bloodType, setBloodType] = useState("unknown");
  const [ageOk, setAgeOk] = useState(false);
  const [radiusM, setRadiusM] = useState("10000");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (status === "authenticated") {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ageOk) {
      setError(t("register.errorAge"));
      return;
    }
    setError(null);
    setSubmitting(true);

    const input: RegisterDonorInput = {
      email: email.trim(),
      password,
      full_name: fullName.trim(),
      age_18_or_older: ageOk,
      blood_type: bloodType,
      travel_radius_m: Number(radiusM),
    };
    if (phone.trim()) input.phone = phone.trim();
    if (lat != null && lng != null) {
      input.latitude = lat;
      input.longitude = lng;
    }

    try {
      await register(input);
      setSubmitting(false);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("register.errorGeneric"));
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-muted/40 flex min-h-screen flex-col px-4">
      <div className="flex justify-end gap-1 py-4">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
      <div className="flex flex-1 items-start justify-center pb-16">
        <Card className="w-full max-w-lg">
          <CardHeader className="items-center text-center">
            <div className="bg-primary/10 text-primary mx-auto flex size-12 items-center justify-center rounded-full">
              <Droplet className="size-6 fill-current" />
            </div>
            <CardTitle className="text-xl">{t("register.title")}</CardTitle>
            <CardDescription>{t("register.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="space-y-4 text-center">
                <p className="text-sm leading-relaxed">
                  {t("register.verifySentBody", { email: email.trim() })}
                </p>
                <Button asChild className="w-full">
                  <Link to="/login">{t("register.backToLogin")}</Link>
                </Button>
              </div>
            ) : (
            <>
            {error && (
              <p
                role="alert"
                className="bg-destructive/10 text-destructive mb-4 rounded-md px-3 py-2 text-sm"
              >
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName">{t("register.fullName")}</Label>
                  <Input
                    id="fullName"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">{t("register.email")}</Label>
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
                  <Label htmlFor="password">{t("register.password")}</Label>
                  <PasswordInput
                    id="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">{t("register.phone")}</Label>
                  <Input
                    id="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bloodType">{t("register.bloodType")}</Label>
                  <Select value={bloodType} onValueChange={setBloodType}>
                    <SelectTrigger id="bloodType" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">
                        {t("register.bloodUnknown")}
                      </SelectItem>
                      {BLOOD_TYPES.map((bt) => (
                        <SelectItem key={bt} value={bt}>
                          {bt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="radius">{t("register.radius")}</Label>
                  <Input
                    id="radius"
                    type="number"
                    min={1}
                    max={100000}
                    value={radiusM}
                    onChange={(e) => setRadiusM(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>{t("register.location")}</Label>
                <p className="text-muted-foreground text-xs">
                  {t("register.locationHelp")}
                </p>
                <LocationPicker
                  lat={lat}
                  lng={lng}
                  onChange={(la, ln) => {
                    setLat(la);
                    setLng(ln);
                  }}
                />
                {lat != null && lng != null && (
                  <p className="text-muted-foreground text-xs">
                    {lat.toFixed(5)}, {lng.toFixed(5)}
                  </p>
                )}
              </div>

              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ageOk}
                  onChange={(e) => setAgeOk(e.target.checked)}
                  className="accent-primary mt-0.5 size-4"
                />
                <span>{t("register.ageConfirm")}</span>
              </label>

              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? t("register.submitting") : t("register.submit")}
              </Button>

              <p className="text-muted-foreground text-center text-sm">
                {t("register.haveAccount")}{" "}
                <Link to="/login" className="text-primary hover:underline">
                  {t("login.submit")}
                </Link>
              </p>
            </form>
            </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
