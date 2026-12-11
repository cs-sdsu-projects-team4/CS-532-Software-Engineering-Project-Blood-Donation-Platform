import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import LocationMap from "../components/LocationMap";
import { ErrorState, Loading } from "@/components/states";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { getMyDonation } from "../lib/donations-api";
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

export default function DonorRecordDetailPage() {
  const { id } = useParams();
  const donationId = Number(id);
  const { t } = useTranslation();

  const load = useCallback(() => getMyDonation(donationId), [donationId]);
  const { data: d, error, loading, reload } = useAsync(load);

  return (
    <section className="max-w-2xl">
      <Link
        to="/donor/records"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("records.title")}
      </Link>

      {loading && <Loading />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && d && (
        <>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            {d.clinic_name}
          </h1>

          <Card className="mt-6">
            <CardContent>
              <dl>
                <Field label={t("records.clinic")}>{d.clinic_name}</Field>
                {d.clinic_address && (
                  <Field label={t("records.address")}>{d.clinic_address}</Field>
                )}
                <Field label={t("records.scheduled")}>
                  {formatDateTime(d.scheduled_at)}
                </Field>
                <Field label={t("records.donated")}>
                  {d.completed_at ? formatDateTime(d.completed_at) : "—"}
                </Field>
                {d.request_notes && (
                  <Field label={t("records.clinicComment")}>
                    {d.request_notes}
                  </Field>
                )}
              </dl>
            </CardContent>
          </Card>

          {d.clinic_latitude != null && d.clinic_longitude != null && (
            <div className="mt-6 space-y-2">
              <h2 className="text-sm font-medium">{t("map.clinicLocation")}</h2>
              <LocationMap lat={d.clinic_latitude} lng={d.clinic_longitude} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
