import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import type { Clinic, CreateClinicInput } from "../types/clinic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Shared create/edit form for clinics. `initial` prefills it for editing. */
export default function ClinicForm({
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
}: {
  initial?: Clinic;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: CreateClinicInput) => Promise<Clinic>;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [name, setName] = useState(initial?.name ?? "");
  const [contactEmail, setContactEmail] = useState(initial?.contact_email ?? "");
  const [contactPhone, setContactPhone] = useState(initial?.contact_phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [latitude, setLatitude] = useState(
    initial?.latitude != null ? String(initial.latitude) : "",
  );
  const [longitude, setLongitude] = useState(
    initial?.longitude != null ? String(initial.longitude) : "",
  );

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError(t("newClinic.errorName"));
      return;
    }
    if ((latitude === "") !== (longitude === "")) {
      setError(t("newClinic.errorLatLng"));
      return;
    }
    setError(null);
    setSubmitting(true);

    const input: CreateClinicInput = { name: name.trim() };
    input.contact_email = contactEmail.trim();
    input.contact_phone = contactPhone.trim();
    input.address = address.trim();
    if (latitude !== "" && longitude !== "") {
      input.latitude = Number(latitude);
      input.longitude = Number(longitude);
    } else {
      input.latitude = null;
      input.longitude = null;
    }

    try {
      const saved = await onSubmit(input);
      navigate(`/admin/clinics/${saved.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("newClinic.errorGeneric"));
      setSubmitting(false);
    }
  }

  const optional = (
    <span className="text-muted-foreground font-normal">
      {t("newClinic.optional")}
    </span>
  );

  return (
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
        <div className="space-y-2">
          <Label htmlFor="name">{t("newClinic.name")}</Label>
          <Input
            id="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">
            {t("newClinic.contactEmail")} {optional}
          </Label>
          <Input
            id="email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">
            {t("newClinic.contactPhone")} {optional}
          </Label>
          <Input
            id="phone"
            type="tel"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="address">
            {t("newClinic.address")} {optional}
          </Label>
          <Input
            id="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="lat">
              {t("newClinic.latitude")} {optional}
            </Label>
            <Input
              id="lat"
              type="number"
              step="any"
              min={-90}
              max={90}
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lng">
              {t("newClinic.longitude")} {optional}
            </Label>
            <Input
              id="lng"
              type="number"
              step="any"
              min={-180}
              max={180}
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" disabled={submitting}>
            {submitting ? submittingLabel : submitLabel}
          </Button>
          <Button asChild variant="ghost">
            <Link to="/admin/clinics">{t("common.cancel")}</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
