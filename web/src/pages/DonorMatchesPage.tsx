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
import { getBookingOptions } from "../lib/availability-api";
import type { DonorMatch, OpenRequest } from "../types/donor";
import LocationMap from "@/components/LocationMap";
import { DateTimePicker } from "@/components/DateTimePicker";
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

function minToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

const DAY_KEYS = ["0", "1", "2", "3", "4", "5", "6"];

function BookDialog({
  matchId,
  clinicLat,
  clinicLng,
  onBooked,
}: {
  matchId: number;
  clinicLat: number | null;
  clinicLng: number | null;
  onBooked: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [slotId, setSlotId] = useState<string>("");
  const [when, setWhen] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => getBookingOptions(matchId), [matchId]);
  const { data: options, loading } = useAsync(load);

  const canConfirm =
    options?.mode === "slots" ? !!slotId : !!when;

  async function confirm() {
    if (!options) return;
    setBusy(true);
    setError(null);
    try {
      if (options.mode === "slots") {
        if (!slotId) return;
        await bookAppointment(matchId, { slot_id: Number(slotId) });
      } else {
        if (!when) return;
        await bookAppointment(matchId, { scheduled_at: when.toISOString() });
      }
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

        {clinicLat != null && clinicLng != null && (
          <div className="space-y-1">
            <Label>{t("map.clinicLocation")}</Label>
            <LocationMap lat={clinicLat} lng={clinicLng} />
          </div>
        )}

        {loading && <p className="text-muted-foreground text-sm">{t("common.loading")}</p>}

        {!loading && options?.mode === "slots" && (
          options.slots.length > 0 ? (
            <div className="space-y-2">
              <Label htmlFor="slot">{t("donorMatches.slot")}</Label>
              <Select value={slotId} onValueChange={setSlotId}>
                <SelectTrigger id="slot" className="w-full">
                  <SelectValue placeholder={t("donorMatches.pickSlot")} />
                </SelectTrigger>
                <SelectContent>
                  {options.slots.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {formatDateTime(s.starts_at)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{t("donorMatches.noSlots")}</p>
          )
        )}

        {!loading && options && options.mode !== "slots" && (
          <div className="space-y-2">
            <Label>{t("donorMatches.slot")}</Label>
            <DateTimePicker value={when} onChange={setWhen} />
            {options.mode === "recurring" && options.hours.length > 0 && (
              <p className="text-muted-foreground text-xs">
                {t("donorMatches.openHours")}:{" "}
                {options.hours
                  .map(
                    (h) =>
                      `${t(`availability.day.${DAY_KEYS[h.weekday]}`)} ${minToHHMM(h.opens_minute)}–${minToHHMM(h.closes_minute)}`,
                  )
                  .join(", ")}
              </p>
            )}
          </div>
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
          <Button onClick={confirm} disabled={busy || !canConfirm}>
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
          {match.status === "accepted" && (
            <BookDialog
              matchId={match.id}
              clinicLat={match.clinic_latitude}
              clinicLng={match.clinic_longitude}
              onBooked={onChanged}
            />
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

  // One unified list: requests you can act on. Matched requests awaiting your
  // response or booking, plus open requests you're eligible for. Declined and
  // expired matches are hidden.
  const actionableMatches =
    matches.data?.filter(
      (m) => m.status === "notified" || m.status === "accepted",
    ) ?? [];
  const openRequests = open.data ?? [];
  const loading = matches.loading || open.loading;
  const errorMsg = matches.error ?? open.error;
  const isEmpty =
    !loading && !errorMsg &&
    actionableMatches.length === 0 &&
    openRequests.length === 0;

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
      {errorMsg && !loading && (
        <div className="bg-destructive/10 text-destructive mt-6 rounded-md px-4 py-3 text-sm">
          {errorMsg}{" "}
          <button type="button" onClick={reloadAll} className="font-medium underline hover:no-underline">
            {t("common.retry")}
          </button>
        </div>
      )}
      {isEmpty && (
        <p className="text-muted-foreground mt-6">{t("donorMatches.empty")}</p>
      )}

      {!loading && !errorMsg && (actionableMatches.length > 0 || openRequests.length > 0) && (
        <div className="mt-6 space-y-3">
          {actionableMatches.map((m) => (
            <MatchCard key={`m-${m.id}`} match={m} onChanged={reloadAll} />
          ))}
          {openRequests.map((req) => (
            <OpenRequestCard key={`o-${req.request_id}`} request={req} onChanged={reloadAll} />
          ))}
        </div>
      )}
    </section>
  );
}
