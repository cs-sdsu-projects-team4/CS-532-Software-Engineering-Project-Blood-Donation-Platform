import { useTranslation } from "react-i18next";

import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { usePagedList } from "../hooks/usePagedList";
import { formatDateTime } from "../lib/format";
import { listActivity } from "../lib/admin-api";
import type { ActivityLog } from "../types/activity";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ActivityPage() {
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(listActivity);
  const { t } = useTranslation();

  function actorLabel(log: ActivityLog): string {
    return log.actor_user_id != null
      ? t("activity.user", { id: log.actor_user_id })
      : t("activity.system");
  }

  function entityLabel(log: ActivityLog): string {
    if (!log.entity_type) {
      return t("common.none");
    }
    return log.entity_id != null
      ? `${log.entity_type} #${log.entity_id}`
      : log.entity_type;
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("activity.title")}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {t("activity.subtitle")}
      </p>

      {loading && <Loading />}

      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("activity.empty")} />
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("activity.col.time")}</TableHead>
                <TableHead>{t("activity.col.action")}</TableHead>
                <TableHead>{t("activity.col.actor")}</TableHead>
                <TableHead>{t("activity.col.entity")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-muted-foreground">
                    {formatDateTime(log.created_at)}
                  </TableCell>
                  <TableCell>
                    <code className="bg-muted rounded px-1.5 py-0.5 text-xs">
                      {log.action}
                    </code>
                  </TableCell>
                  <TableCell>{actorLabel(log)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {entityLabel(log)}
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
