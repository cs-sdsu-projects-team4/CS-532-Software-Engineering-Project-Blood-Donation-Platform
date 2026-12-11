import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { useAsync } from "../hooks/useAsync";
import { usePagedList } from "../hooks/usePagedList";
import { formatDateTime } from "../lib/format";
import {
  getClinicDonation,
  listDonorDonationHistory,
} from "../lib/donations-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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

// The donor's full cross-clinic donation history, lazily loaded when expanded.
function DonorHistory({ donorUserId }: { donorUserId: number }) {
  const { t } = useTranslation();
  const fetchPage = useCallback(
    (opts: { limit?: number; offset?: number }) =>
      listDonorDonationHistory(donorUserId, opts),
    [donorUserId],
  );
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(fetchPage);

  return (
    <div className="mt-4">
      {loading && <Loading />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("clinicRecords.historyEmpty")} />
      )}
      {!loading && !error && data && data.length > 0 && (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("clinicRecords.col.clinic")}</TableHead>
                <TableHead>{t("clinicRecords.col.scheduled")}</TableHead>
                <TableHead>{t("clinicRecords.col.donated")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.clinic_name}</TableCell>
                  <TableCell>{formatDateTime(d.scheduled_at)}</TableCell>
                  <TableCell>
                    {d.completed_at ? formatDateTime(d.completed_at) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {!loading && !error && (
        <Pagination
          page={page}
          hasPrev={hasPrev}
          hasNext={hasNext}
          onPrev={prev}
          onNext={next}
        />
      )}
    </div>
  );
}

export default function ClinicRecordDetailPage() {
  const { id } = useParams();
  const donationId = Number(id);
  const { t } = useTranslation();
  const [showHistory, setShowHistory] = useState(false);

  const load = useCallback(() => getClinicDonation(donationId), [donationId]);
  const { data: d, error, loading, reload } = useAsync(load);

  return (
    <section className="max-w-2xl">
      <Link
        to="/records"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("clinicRecords.title")}
      </Link>

      {loading && <Loading />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && d && (
        <>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            {d.donor_name}
          </h1>

          <Card className="mt-6">
            <CardContent>
              <dl>
                <Field label={t("clinicRecords.bloodType")}>
                  {d.donor_blood_type ?? t("common.none")}
                </Field>
                <Field label={t("clinicRecords.email")}>{d.donor_email}</Field>
                {d.donor_phone && (
                  <Field label={t("clinicRecords.phone")}>{d.donor_phone}</Field>
                )}
                <Field label={t("clinicRecords.scheduled")}>
                  {formatDateTime(d.scheduled_at)}
                </Field>
                <Field label={t("clinicRecords.donated")}>
                  {d.completed_at ? formatDateTime(d.completed_at) : "—"}
                </Field>
                {d.request_notes && (
                  <Field label={t("clinicRecords.comment")}>
                    {d.request_notes}
                  </Field>
                )}
              </dl>
            </CardContent>
          </Card>

          <h2 className="mt-8 text-lg font-semibold">
            {t("clinicRecords.screening")}
          </h2>
          {d.screening ? (
            <Card className="mt-3 overflow-hidden py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("clinicRecords.question")}</TableHead>
                    <TableHead>{t("clinicRecords.answer")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.screening.answers.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>{a.prompt}</TableCell>
                      <TableCell>
                        {a.answer
                          ? t("clinicRecords.answerYes")
                          : t("clinicRecords.answerNo")}
                        {a.flagged && (
                          <Badge
                            variant="outline"
                            className="ml-2 border-amber-200 bg-amber-50 text-amber-700"
                          >
                            {t("clinicRecords.flagged")}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <p className="text-muted-foreground mt-3 text-sm">
              {t("clinicRecords.noScreening")}
            </p>
          )}

          <div className="mt-8">
            <Button
              variant="outline"
              onClick={() => setShowHistory((s) => !s)}
              aria-expanded={showHistory}
            >
              {showHistory
                ? t("clinicRecords.hideHistory")
                : t("clinicRecords.viewHistory")}
            </Button>
            {showHistory && <DonorHistory donorUserId={d.donor_user_id} />}
          </div>
        </>
      )}
    </section>
  );
}
