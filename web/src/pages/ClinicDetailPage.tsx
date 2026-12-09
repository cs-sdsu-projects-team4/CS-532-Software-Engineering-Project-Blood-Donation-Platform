import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import ClinicMembers from "../components/ClinicMembers";
import ConfirmDialog from "../components/ConfirmDialog";
import LocationMap from "../components/LocationMap";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { deleteClinic, getClinic } from "../lib/admin-api";
import { Button } from "@/components/ui/button";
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

  const navigate = useNavigate();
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
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {clinic.name}
            </h1>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to={`/admin/clinics/${clinic.id}/edit`}>
                  <Pencil className="size-4" />
                  {t("common.edit")}
                </Link>
              </Button>
              <ConfirmDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <Trash2 className="size-4" />
                    {t("common.delete")}
                  </Button>
                }
                title={t("clinicDetail.deleteTitle")}
                description={t("clinicDetail.deleteBody", { name: clinic.name })}
                confirmLabel={t("common.delete")}
                destructive
                onConfirm={async () => {
                  await deleteClinic(clinic.id);
                  navigate("/admin/clinics", { replace: true });
                }}
              />
            </div>
          </div>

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
                  {clinic.latitude != null && clinic.longitude != null ? (
                    <LocationMap lat={clinic.latitude} lng={clinic.longitude} />
                  ) : (
                    t("common.none")
                  )}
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
