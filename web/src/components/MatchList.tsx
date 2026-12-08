import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { listRequestMatches } from "../lib/requests-api";
import type { MatchStatus } from "../types/match";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const MATCH_STYLES: Record<MatchStatus, string> = {
  notified: "border-amber-200 bg-amber-50 text-amber-700",
  accepted: "border-green-200 bg-green-50 text-green-700",
  declined: "border-red-200 bg-red-50 text-red-700",
  expired: "border-border bg-muted text-muted-foreground",
};

function formatDistance(meters: number | null): string {
  if (meters == null) {
    return "—";
  }
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${Math.round(meters)} m`;
}

export default function MatchList({ requestId }: { requestId: number }) {
  const load = useCallback(
    () => listRequestMatches(requestId),
    [requestId],
  );
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{t("matches.title")}</h2>

      {loading && (
        <p className="text-muted-foreground mt-3 text-sm" role="status">
          {t("common.loading")}
        </p>
      )}

      {error && !loading && (
        <div className="bg-destructive/10 text-destructive mt-3 rounded-md px-4 py-3 text-sm">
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
        <p className="text-muted-foreground mt-3 text-sm">
          {t("matches.empty")}
        </p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-3 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("matches.col.donor")}</TableHead>
                <TableHead>{t("matches.col.contact")}</TableHead>
                <TableHead>{t("matches.col.distance")}</TableHead>
                <TableHead>{t("matches.col.status")}</TableHead>
                <TableHead>{t("matches.col.responded")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((match) => (
                <TableRow key={match.id}>
                  <TableCell className="font-medium">
                    {match.full_name}
                  </TableCell>
                  <TableCell>
                    <a
                      href={`mailto:${match.email}`}
                      className="text-primary hover:underline"
                    >
                      {match.email}
                    </a>
                    {match.phone && (
                      <span className="text-muted-foreground block">
                        {match.phone}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{formatDistance(match.distance_m)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={MATCH_STYLES[match.status]}>
                      {t(`matchStatus.${match.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDateTime(match.responded_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}
