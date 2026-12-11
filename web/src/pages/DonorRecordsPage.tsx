import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { usePagedList } from "../hooks/usePagedList";
import { formatDateTime } from "../lib/format";
import { listMyDonations } from "../lib/donations-api";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function DonorRecordsPage() {
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(listMyDonations);
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("records.title")}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {t("records.subtitle")}
      </p>

      {loading && <Loading />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("records.empty")} />
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("records.col.clinic")}</TableHead>
                <TableHead>{t("records.col.scheduled")}</TableHead>
                <TableHead>{t("records.col.donated")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow
                  key={d.id}
                  onClick={() => navigate(`/donor/records/${d.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/donor/records/${d.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="link"
                  aria-label={t("records.viewDetail", {
                    clinic: d.clinic_name,
                  })}
                  className="focus-visible:ring-ring cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                >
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
    </section>
  );
}
