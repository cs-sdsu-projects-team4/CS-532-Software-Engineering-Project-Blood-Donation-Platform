import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  bookAppointment,
  listMyAppointments,
  listMyMatches,
  listOpenRequests,
  respondToMatch,
  respondToOpenRequest,
} from "../lib/donor-api";
import { getBookingOptions } from "../lib/availability-api";
import type { DonorMatch, OpenRequest } from "../types/donor";
import type { BookingOptions } from "../types/availability";
import LocationMap from "@/components/LocationMap";
import { DateTimePicker } from "@/components/DateTimePicker";
import { EmptyState, ErrorState, Loading } from "@/components/states";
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

/**
 * The single reserve step (#3): booking IS accepting. For a match the id is known
 * up front; for an open request we materialise the match (accept) when the dialog
 * opens, then load its booking options. The picker is capped at needed_by so a
 * donor can't choose a time the clinic can't use (#1).
 */
function BookDialog({
  resolveMatchId,
  clinicLat,
  clinicLng,
  neededBy,
  onBooked,
}: {
  resolveMatchId: () => Promise<number>;
  clinicLat: number | null;
  clinicLng: number | null;
  neededBy: string | null;
  onBooked: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [matchId, setMatchId] = useState<number | null>(null);
  const [options, setOptions] = useState<BookingOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [slotId, setSlotId] = useState<string>("");
  const [when, setWhen] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxDate = useMemo(
    () => (neededBy ? new Date(neededBy) : undefined),
    [neededBy],
  );
  const slots = useMemo(() => {
    if (options?.mode !== "slots") return [];
    const cap = maxDate?.getTime();
    return cap
      ? options.slots.filter((s) => new Date(s.starts_at).getTime() <= cap)
      : options.slots;
  }, [options, maxDate]);

  // Resolve the match + load options once, when the dialog first opens.
  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next && !options && !loading) {
      setLoading(true);
      setError(null);
      try {
        const id = matchId ?? (await resolveMatchId());
        setMatchId(id);
        setOptions(await getBookingOptions(id));
      } catch (err) {
        setError(err instanceof Error ? err.message : t("common.actionFailed"));
      } finally {
        setLoading(false);
      }
    }
  }

  const canConfirm = options?.mode === "slots" ? !!slotId : !!when;

  async function confirm() {
    if (!options || matchId == null) return;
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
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

        {loading && <Loading />}

        {!loading && options?.mode === "slots" &&
          (slots.length > 0 ? (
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
          ))}

        {!loading && options && options.mode !== "slots" && (
          <div className="space-y-2">
            <Label htmlFor="when">{t("donorMatches.slot")}</Label>
            <DateTimePicker
              id="when"
              value={when}
              onChange={setWhen}
              minDate={new Date()}
              maxDate={maxDate}
            />
            {maxDate && (
              <p className="text-muted-foreground text-xs">
                {t("donorMatches.neededBy")}: {formatDateTime(neededBy)}
              </p>
            )}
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
          <Button onClick={confirm} disabled={busy || loading || !canConfirm}>
            {t("donorMatches.book")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OpportunityCard({
  clinicName,
  statusBadge,
  bloodType,
  urgency,
  distanceM,
  neededBy,
  children,
}: {
  clinicName: string;
  statusBadge?: React.ReactNode;
  bloodType: string;
  urgency: string;
  distanceM: number | null;
  neededBy: string | null;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">{clinicName}</span>
            {statusBadge}
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("donorMatches.needs", { type: bloodType, urgency: t(`urgency.${urgency}`) })}{" "}
            · {formatDistance(distanceM)} · {t("donorMatches.neededBy")}:{" "}
            {formatDateTime(neededBy)}
          </p>
        </div>
        <div className="flex items-center gap-2">{children}</div>
      </CardContent>
    </Card>
  );
}

function MatchCard({ match, onChanged }: { match: DonorMatch; onChanged: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decline() {
    setBusy(true);
    setError(null);
    try {
      await respondToMatch(match.id, "decline");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
      setBusy(false);
    }
  }

  return (
    <OpportunityCard
      clinicName={match.clinic_name}
      statusBadge={
        <Badge variant="outline" className={MATCH_STYLES[match.status]}>
          {t(`matchStatus.${match.status}`)}
        </Badge>
      }
      bloodType={match.blood_type}
      urgency={match.urgency}
      distanceM={match.distance_m}
      neededBy={match.needed_by}
    >
      <BookDialog
        resolveMatchId={() => Promise.resolve(match.id)}
        clinicLat={match.clinic_latitude}
        clinicLng={match.clinic_longitude}
        neededBy={match.needed_by}
        onBooked={onChanged}
      />
      {match.status === "notified" && (
        <Button size="sm" variant="outline" disabled={busy} onClick={decline}>
          {t("donorMatches.decline")}
        </Button>
      )}
      {error && (
        <span role="alert" className="text-destructive text-xs">
          {error}
        </span>
      )}
    </OpportunityCard>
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

  async function decline() {
    setBusy(true);
    setError(null);
    try {
      await respondToOpenRequest(request.request_id, "decline");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
      setBusy(false);
    }
  }

  return (
    <OpportunityCard
      clinicName={request.clinic_name}
      bloodType={request.blood_type}
      urgency={request.urgency}
      distanceM={request.distance_m}
      neededBy={request.needed_by}
    >
      <BookDialog
        resolveMatchId={async () =>
          (await respondToOpenRequest(request.request_id, "accept")).match_id
        }
        clinicLat={null}
        clinicLng={null}
        neededBy={request.needed_by}
        onBooked={onChanged}
      />
      <Button size="sm" variant="outline" disabled={busy} onClick={decline}>
        {t("donorMatches.decline")}
      </Button>
      {error && (
        <span role="alert" className="text-destructive text-xs">
          {error}
        </span>
      )}
    </OpportunityCard>
  );
}

export default function DonorMatchesPage() {
  const { t } = useTranslation();
  const loadMatches = useCallback(() => listMyMatches(), []);
  const matches = useAsync(loadMatches);
  const loadOpen = useCallback(() => listOpenRequests(), []);
  const open = useAsync(loadOpen);
  const loadAppts = useCallback(() => listMyAppointments(), []);
  const appts = useAsync(loadAppts);

  // Booking + cancel keep match and appointment state in sync, so refresh all three.
  const reloadAll = useCallback(() => {
    matches.reload();
    open.reload();
    appts.reload();
  }, [matches, open, appts]);

  // Requests that already have a live booking live on the Appointments page, not
  // here, so filter them out to avoid a stale "Book" on something already booked.
  const bookedRequestIds = useMemo(
    () =>
      new Set(
        (appts.data ?? [])
          .filter((a) => a.status === "scheduled")
          .map((a) => a.request_id),
      ),
    [appts.data],
  );

  const actionableMatches =
    matches.data?.filter(
      (m) =>
        (m.status === "notified" || m.status === "accepted") &&
        !bookedRequestIds.has(m.request_id),
    ) ?? [];
  const openRequests =
    open.data?.filter((r) => !bookedRequestIds.has(r.request_id)) ?? [];

  const loading = matches.loading || open.loading || appts.loading;
  const errorMsg = matches.error ?? open.error ?? appts.error;
  const isEmpty =
    !loading &&
    !errorMsg &&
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

      {loading && <Loading />}
      {errorMsg && !loading && <ErrorState message={errorMsg} onRetry={reloadAll} />}
      {isEmpty && <EmptyState message={t("donorMatches.empty")} />}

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
