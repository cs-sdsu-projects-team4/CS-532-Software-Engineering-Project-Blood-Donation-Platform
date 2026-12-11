import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { usePagedList } from "../hooks/usePagedList";
import { formatDateTime } from "../lib/format";
import { listRequests } from "../lib/requests-api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function RequestsPage() {
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(listRequests);
  const { t } = useTranslation();

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("requests.title")}
        </h1>
        <Button asChild>
          <Link to="/requests/new">
            <Plus className="size-4" />
            {t("requests.new")}
          </Link>
        </Button>
      </div>

      {loading && <Loading />}

      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("requests.empty")} />
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("requests.col.id")}</TableHead>
                <TableHead>{t("requests.col.bloodType")}</TableHead>
                <TableHead>{t("requests.col.units")}</TableHead>
                <TableHead>{t("requests.col.urgency")}</TableHead>
                <TableHead>{t("requests.col.status")}</TableHead>
                <TableHead>{t("requests.col.neededBy")}</TableHead>
                <TableHead>{t("requests.col.created")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((req) => (
                <TableRow key={req.id}>
                  <TableCell>
                    <Link
                      to={`/requests/${req.id}`}
                      className="text-primary font-medium hover:underline"
                    >
                      #{req.id}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">{req.blood_type}</TableCell>
                  <TableCell>{req.units_needed}</TableCell>
                  <TableCell>{t(`urgency.${req.urgency}`)}</TableCell>
                  <TableCell>
                    <StatusBadge status={req.status} />
                  </TableCell>
                  <TableCell>{formatDateTime(req.needed_by)}</TableCell>
                  <TableCell>{formatDateTime(req.created_at)}</TableCell>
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
