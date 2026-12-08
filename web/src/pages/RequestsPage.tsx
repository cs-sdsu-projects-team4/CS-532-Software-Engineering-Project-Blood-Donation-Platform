import { useCallback } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

import StatusBadge from "../components/StatusBadge";
import { useAsync } from "../hooks/useAsync";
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
  const load = useCallback(() => listRequests(), []);
  const { data, error, loading, reload } = useAsync(load);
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

      {!loading && !error && data && data.length === 0 && (
        <p className="text-muted-foreground mt-6">{t("requests.empty")}</p>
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
    </section>
  );
}
