import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { useAsync } from "../hooks/useAsync";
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

const RECENT_LIMIT = 100;

export default function ActivityPage() {
  const load = useCallback(() => listActivity(RECENT_LIMIT), []);
  const { data, error, loading, reload } = useAsync(load);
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
        {t("activity.subtitle", { count: RECENT_LIMIT })}
      </p>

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
        <p className="text-muted-foreground mt-6">{t("activity.empty")}</p>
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
    </section>
  );
}
