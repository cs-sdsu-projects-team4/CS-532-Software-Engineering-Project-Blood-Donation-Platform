import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import AppointmentStatusBadge from "../components/AppointmentStatusBadge";
import LocationMap from "../components/LocationMap";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { getMyAppointment } from "../lib/donor-api";
import { Card, CardContent } from "@/components/ui/card";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-border/60 border-b py-3 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd className="mt-1 text-sm sm:col-span-2 sm:mt-0">{children}</dd>
    </div>
  );
}

export default function DonorAppointmentDetailPage() {
  const { id } = useParams();
  const apptId = Number(id);
  const { t } = useTranslation();

  const load = useCallback(() => getMyAppointment(apptId), [apptId]);
  const { data: appt, error, loading, reload } = useAsync(load);

  return (
    <section className="max-w-2xl">
      <Link
        to="/donor/appointments"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("donorAppointments.title")}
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

      {!loading && !error && appt && (
        <>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            {appt.clinic_name}
          </h1>

          <Card className="mt-6">
            <CardContent>
              <dl>
                <Field label={t("donorAppointmentDetail.scheduled")}>
                  {formatDateTime(appt.scheduled_at)}
                </Field>
                <Field label={t("donorAppointmentDetail.status")}>
                  <AppointmentStatusBadge status={appt.status} />
                </Field>
                <Field label={t("donorAppointmentDetail.clinic")}>
                  {appt.clinic_name}
                </Field>
                {appt.clinic_address && (
                  <Field label={t("donorAppointmentDetail.address")}>
                    {appt.clinic_address}
                  </Field>
                )}
              </dl>
            </CardContent>
          </Card>

          {appt.clinic_latitude != null && appt.clinic_longitude != null && (
            <div className="mt-6 space-y-2">
              <h2 className="text-sm font-medium">
                {t("map.clinicLocation")}
              </h2>
              <LocationMap
                lat={appt.clinic_latitude}
                lng={appt.clinic_longitude}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
