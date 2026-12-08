import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { createClinic } from "../lib/admin-api";
import type { CreateClinicInput } from "../types/clinic";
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

export default function NewClinicPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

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
    if (contactEmail.trim()) input.contact_email = contactEmail.trim();
    if (contactPhone.trim()) input.contact_phone = contactPhone.trim();
    if (address.trim()) input.address = address.trim();
    if (latitude !== "" && longitude !== "") {
      input.latitude = Number(latitude);
      input.longitude = Number(longitude);
    }

    try {
      const created = await createClinic(input);
      navigate(`/admin/clinics/${created.id}`, { replace: true });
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
    <section className="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{t("newClinic.title")}</CardTitle>
          <CardDescription>{t("newClinic.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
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
                {submitting ? t("newClinic.submitting") : t("newClinic.submit")}
              </Button>
              <Button asChild variant="ghost">
                <Link to="/admin/clinics">{t("common.cancel")}</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
