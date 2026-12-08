import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import ClinicMembers from "../components/ClinicMembers";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { getClinic } from "../lib/admin-api";
import { Card, CardContent } from "@/components/ui/card";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-border/60 border-b py-3 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd className="mt-1 text-sm sm:col-span-2 sm:mt-0">{children}</dd>
    </div>
  );
}

export default function ClinicDetailPage() {
  const { id } = useParams();
  const clinicId = Number(id);
  const { t } = useTranslation();

  const load = useCallback(() => getClinic(clinicId), [clinicId]);
  const { data: clinic, error, loading, reload } = useAsync(load);

  return (
    <section className="max-w-2xl">
      <Link
        to="/admin/clinics"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("clinics.title")}
      </Link>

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

      {!loading && !error && clinic && (
        <>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            {clinic.name}
          </h1>

          <Card className="mt-6 py-2">
            <CardContent>
              <dl>
                <Field label={t("clinicDetail.contactEmail")}>
                  {clinic.contact_email ?? t("common.none")}
                </Field>
                <Field label={t("clinicDetail.contactPhone")}>
                  {clinic.contact_phone ?? t("common.none")}
                </Field>
                <Field label={t("clinicDetail.address")}>
                  {clinic.address ?? t("common.none")}
                </Field>
                <Field label={t("clinicDetail.location")}>
                  {clinic.latitude != null && clinic.longitude != null
                    ? `${clinic.latitude}, ${clinic.longitude}`
                    : t("common.none")}
                </Field>
                <Field label={t("clinicDetail.created")}>
                  {formatDateTime(clinic.created_at)}
                </Field>
              </dl>
            </CardContent>
          </Card>

          <ClinicMembers clinicId={clinic.id} />
        </>
      )}
    </section>
  );
}
