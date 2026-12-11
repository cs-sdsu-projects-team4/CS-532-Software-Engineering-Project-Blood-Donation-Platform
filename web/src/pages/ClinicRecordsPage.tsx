import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { usePagedList } from "../hooks/usePagedList";
import { formatDateTime } from "../lib/format";
import { listClinicDonations } from "../lib/donations-api";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ClinicRecordsPage() {
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(listClinicDonations);
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("clinicRecords.title")}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {t("clinicRecords.subtitle")}
      </p>

      {loading && <Loading />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("clinicRecords.empty")} />
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("clinicRecords.col.donor")}</TableHead>
                <TableHead>{t("clinicRecords.col.bloodType")}</TableHead>
                <TableHead>{t("clinicRecords.col.scheduled")}</TableHead>
                <TableHead>{t("clinicRecords.col.donated")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow
                  key={d.id}
                  onClick={() => navigate(`/records/${d.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/records/${d.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="link"
                  aria-label={t("clinicRecords.viewDetail", {
                    donor: d.donor_name,
                  })}
                  className="focus-visible:ring-ring cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                >
                  <TableCell className="font-medium">{d.donor_name}</TableCell>
                  <TableCell>{d.donor_blood_type ?? t("common.none")}</TableCell>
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
    </section>
  );
}
