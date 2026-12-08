import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  bookAppointment,
  listMyMatches,
  listOpenRequests,
  respondToMatch,
  respondToOpenRequest,
} from "../lib/donor-api";
import { listMatchSlots } from "../lib/slots-api";
import type { DonorMatch, OpenRequest } from "../types/donor";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

function BookDialog({ matchId, onBooked }: { matchId: number; onBooked: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [slotId, setSlotId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => listMatchSlots(matchId), [matchId]);
  const { data: slots, loading } = useAsync(load);

  async function confirm() {
    if (!slotId) return;
    setBusy(true);
    setError(null);
    try {
      await bookAppointment(matchId, Number(slotId));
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
        {loading ? (
          <p className="text-muted-foreground text-sm">{t("common.loading")}</p>
        ) : slots && slots.length > 0 ? (
          <div className="space-y-2">
            <Label htmlFor="slot">{t("donorMatches.slot")}</Label>
            <Select value={slotId} onValueChange={setSlotId}>
              <SelectTrigger id="slot" className="w-full">
                <SelectValue placeholder={t("donorMatches.pickSlot")} />
              </SelectTrigger>
              <SelectContent>
                {slots.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {formatDateTime(s.starts_at)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">{t("donorMatches.noSlots")}</p>
        )}
        {error && (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button onClick={confirm} disabled={busy || !slotId}>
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
            · {formatDistance(match.distance_m)} · {t("donorMatches.neededBy")}:{" "}
            {formatDateTime(match.needed_by)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {match.status === "notified" && (
            <>
              <Button size="sm" disabled={busy} onClick={() => respond("accept")}>
                {t("donorMatches.accept")}
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => respond("decline")}>
                {t("donorMatches.decline")}
              </Button>
            </>
          )}
          {match.status === "accepted" && <BookDialog matchId={match.id} onBooked={onChanged} />}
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

function OpenRequestCard({
  request,
  onChanged,
}: {
  request: OpenRequest;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function respond(decision: "accept" | "decline") {
    setBusy(true);
    setError(null);
    try {
      await respondToOpenRequest(request.request_id, decision);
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
          <span className="font-semibold">{request.clinic_name}</span>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("donorMatches.needs", {
              type: request.blood_type,
              urgency: t(`urgency.${request.urgency}`),
            })}{" "}
            · {formatDistance(request.distance_m)} · {t("donorMatches.neededBy")}:{" "}
            {formatDateTime(request.needed_by)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={busy} onClick={() => respond("accept")}>
            {t("donorMatches.accept")}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => respond("decline")}>
            {t("donorMatches.decline")}
          </Button>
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
  const loadMatches = useCallback(() => listMyMatches(), []);
  const matches = useAsync(loadMatches);
  const loadOpen = useCallback(() => listOpenRequests(), []);
  const open = useAsync(loadOpen);
  const { t } = useTranslation();

  // A response to an open request becomes a match, so refresh both lists.
  const reloadAll = useCallback(() => {
    matches.reload();
    open.reload();
  }, [matches, open]);

  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("donorMatches.title")}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("donorMatches.subtitle")}
        </p>

        {matches.loading && (
          <p className="text-muted-foreground mt-6" role="status">
            {t("common.loading")}
          </p>
        )}
        {matches.error && !matches.loading && (
          <div className="bg-destructive/10 text-destructive mt-6 rounded-md px-4 py-3 text-sm">
            {matches.error}{" "}
            <button type="button" onClick={matches.reload} className="font-medium underline hover:no-underline">
              {t("common.retry")}
            </button>
          </div>
        )}
        {!matches.loading && !matches.error && matches.data && matches.data.length === 0 && (
          <p className="text-muted-foreground mt-6">{t("donorMatches.empty")}</p>
        )}
        {!matches.loading && !matches.error && matches.data && matches.data.length > 0 && (
          <div className="mt-6 space-y-3">
            {matches.data.map((m) => (
              <MatchCard key={m.id} match={m} onChanged={reloadAll} />
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold">{t("donorMatches.openTitle")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("donorMatches.openSubtitle")}
        </p>

        {!open.loading && !open.error && open.data && open.data.length === 0 && (
          <p className="text-muted-foreground mt-4 text-sm">
            {t("donorMatches.openEmpty")}
          </p>
        )}
        {open.error && (
          <div className="bg-destructive/10 text-destructive mt-4 rounded-md px-4 py-3 text-sm">
            {open.error}
          </div>
        )}
        {!open.loading && !open.error && open.data && open.data.length > 0 && (
          <div className="mt-4 space-y-3">
            {open.data.map((req) => (
              <OpenRequestCard key={req.request_id} request={req} onChanged={reloadAll} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
