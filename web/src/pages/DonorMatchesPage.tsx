import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  bookAppointment,
  listMyMatches,
  respondToMatch,
} from "../lib/donor-api";
import type { DonorMatch } from "../types/donor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MATCH_STYLES: Record<DonorMatch["status"], string> = {
  notified: "border-amber-200 bg-amber-50 text-amber-700",
  accepted: "border-green-200 bg-green-50 text-green-700",
  declined: "border-red-200 bg-red-50 text-red-700",
  expired: "border-border bg-muted text-muted-foreground",
};

function formatDistance(meters: number | null): string {
  if (meters == null) return "—";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function BookDialog({
  matchId,
  onBooked,
}: {
  matchId: number;
  onBooked: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!when) return;
    setBusy(true);
    setError(null);
    try {
      await bookAppointment(matchId, new Date(when).toISOString());
      setOpen(false);
      onBooked();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">{t("donorMatches.book")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("donorMatches.bookTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="when">{t("donorMatches.slot")}</Label>
          <Input
            id="when"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button onClick={confirm} disabled={busy || !when}>
            {t("donorMatches.book")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MatchCard({ match, onChanged }: { match: DonorMatch; onChanged: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function respond(decision: "accept" | "decline") {
    setBusy(true);
    setError(null);
    try {
      await respondToMatch(match.id, decision);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">{match.clinic_name}</span>
            <Badge variant="outline" className={MATCH_STYLES[match.status]}>
              {t(`matchStatus.${match.status}`)}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("donorMatches.needs", {
              type: match.blood_type,
              urgency: t(`urgency.${match.urgency}`),
            })}{" "}
            · {formatDistance(match.distance_m)} ·{" "}
            {t("donorMatches.neededBy")}: {formatDateTime(match.needed_by)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {match.status === "notified" && (
            <>
              <Button size="sm" disabled={busy} onClick={() => respond("accept")}>
                {t("donorMatches.accept")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => respond("decline")}
              >
                {t("donorMatches.decline")}
              </Button>
            </>
          )}
          {match.status === "accepted" && (
            <BookDialog matchId={match.id} onBooked={onChanged} />
          )}
          {error && (
            <span role="alert" className="text-destructive text-xs">
              {error}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function DonorMatchesPage() {
  const load = useCallback(() => listMyMatches(), []);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("donorMatches.title")}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {t("donorMatches.subtitle")}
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
        <p className="text-muted-foreground mt-6">{t("donorMatches.empty")}</p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <div className="mt-6 space-y-3">
          {data.map((m) => (
            <MatchCard key={m.id} match={m} onChanged={reload} />
          ))}
        </div>
      )}
    </section>
  );
}
