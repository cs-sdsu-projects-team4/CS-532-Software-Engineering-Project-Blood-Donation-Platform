import { useCallback, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { format } from "date-fns";

import LocationPicker from "@/components/LocationPicker";
import { DatePicker } from "@/components/DateTimePicker";
import { useAsync } from "../hooks/useAsync";
import { getMyProfile, updateMyProfile } from "../lib/donor-api";
import type { DonorProfile, UpdateProfileInput } from "../types/donor";
import { BLOOD_TYPES } from "../types/request";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function ProfileForm({ profile }: { profile: DonorProfile }) {
  const { t } = useTranslation();
  const [bloodType, setBloodType] = useState(profile.blood_type);
  const [available, setAvailable] = useState(profile.is_available);
  const [radiusM, setRadiusM] = useState(String(profile.travel_radius_m));
  const [lat, setLat] = useState<number | null>(profile.latitude);
  const [lng, setLng] = useState<number | null>(profile.longitude);
  const [lastDonation, setLastDonation] = useState<Date | null>(
    profile.last_donation_date
      ? (() => {
          const [y, m, d] = profile.last_donation_date.split("-").map(Number);
          return new Date(y, m - 1, d);
        })()
      : null,
  );

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    const input: UpdateProfileInput = {
      blood_type: bloodType,
      is_available: available,
      travel_radius_m: Number(radiusM),
      latitude: lat,
      longitude: lng,
      last_donation_date: lastDonation ? format(lastDonation, "yyyy-MM-dd") : null,
    };

    try {
      await updateMyProfile(input);
      setMessage(t("donorProfile.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {message && (
        <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm"
        >
          {error}
        </p>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={available}
          onChange={(e) => setAvailable(e.target.checked)}
          className="accent-primary size-4"
        />
        <span>{t("donorProfile.available")}</span>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="bloodType">{t("donorProfile.bloodType")}</Label>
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
          <Label htmlFor="radius">{t("donorProfile.radius")}</Label>
          <Input
            id="radius"
            type="number"
            min={1}
            max={100000}
            value={radiusM}
            onChange={(e) => setRadiusM(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastDonation">
            {t("donorProfile.lastDonation")}{" "}
            <span className="text-muted-foreground font-normal">
              {t("register.optional")}
            </span>
          </Label>
          <DatePicker
            id="lastDonation"
            value={lastDonation}
            onChange={setLastDonation}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("donorProfile.location")}</Label>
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

      <Button type="submit" disabled={saving}>
        {saving ? t("donorProfile.saving") : t("donorProfile.save")}
      </Button>
    </form>
  );
}

export default function DonorProfilePage() {
  const load = useCallback(() => getMyProfile(), []);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  return (
    <section className="max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("donorProfile.title")}
        </h1>
        <Button asChild variant="outline" size="sm">
          <Link to="/screening">{t("donorProfile.updateScreening")}</Link>
        </Button>
      </div>

      {loading && (
        <p className="text-muted-foreground mt-6" role="status">
          {t("common.loading")}
        </p>
      )}

      {error && !loading && (
        <div className="bg-destructive/10 text-destructive mt-6 rounded-md px-4 py-3 text-sm">
          {error}{" "}
          <button
            type="button"
            onClick={reload}
            className="font-medium underline hover:no-underline"
          >
            {t("common.retry")}
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>{t("donorProfile.heading")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm profile={data} />
          </CardContent>
        </Card>
      )}
    </section>
  );
}
