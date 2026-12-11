import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import ConfirmDialog from "../components/ConfirmDialog";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  bookAppointment,
  cancelMyAppointment,
  getMyProfile,
  listMyAppointments,
  listMyMatches,
  listOpenRequests,
  respondToMatch,
  respondToOpenRequest,
} from "../lib/donor-api";
import { getBookingOptions } from "../lib/availability-api";
import type { Appointment } from "../types/appointment";
import type { DonorMatch, OpenRequest } from "../types/donor";
import type { BookingOptions } from "../types/availability";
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

// Mirrors backend matching.MinDonationIntervalDays. Used only to gray out the
// Book button early; the backend remains the source of truth on eligibility.
const DONATION_COOLDOWN_DAYS = 56;

function formatDistance(meters: number | null): string {
  if (meters == null) return "—";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function minToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

const DAY_KEYS = ["0", "1", "2", "3", "4", "5", "6"];

function isPast(neededBy: string | null): boolean {
  return neededBy != null && new Date(neededBy).getTime() < Date.now();
}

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
  note,
  children,
}: {
  clinicName: string;
  statusBadge?: React.ReactNode;
  bloodType: string;
  urgency: string;
  distanceM: number | null;
  neededBy: string | null;
  note?: string | null;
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
          {note && (
            <p className="text-muted-foreground mt-1 text-xs italic">
              {t("donorMatches.clinicComment")}: {note}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">{children}</div>
      </CardContent>
    </Card>
  );
}

// A match the donor has already booked: no Book button, just "Booked" + Cancel (#1).
function BookedCard({
  match,
  appointment,
  onChanged,
}: {
  match: DonorMatch;
  appointment: Appointment;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  return (
    <OpportunityCard
      clinicName={match.clinic_name}
      statusBadge={
        <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700">
          {t("donorMatches.booked")}
        </Badge>
      }
      bloodType={match.blood_type}
      urgency={match.urgency}
      distanceM={match.distance_m}
      neededBy={match.needed_by}
      note={match.notes}
    >
      <span className="text-muted-foreground text-sm">
        {formatDateTime(appointment.scheduled_at)}
      </span>
      <ConfirmDialog
        trigger={
          <Button size="sm" variant="outline">
            {t("donorMatches.cancelBooking")}
          </Button>
        }
        title={t("donorMatches.cancelTitle")}
        description={t("donorMatches.cancelBody")}
        confirmLabel={t("donorMatches.cancelBooking")}
        destructive
        onConfirm={async () => {
          await cancelMyAppointment(appointment.id);
          onChanged();
        }}
      />
    </OpportunityCard>
  );
}

function MatchCard({
  match,
  canBook,
  onChanged,
}: {
  match: DonorMatch;
  canBook: boolean;
  onChanged: () => void;
}) {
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
        match.status === "accepted" ? (
          <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700">
            {t("matchStatus.accepted")}
          </Badge>
        ) : undefined
      }
      bloodType={match.blood_type}
      urgency={match.urgency}
      distanceM={match.distance_m}
      neededBy={match.needed_by}
      note={match.notes}
    >
      {canBook ? (
        <BookDialog
          resolveMatchId={() => Promise.resolve(match.id)}
          clinicLat={match.clinic_latitude}
          clinicLng={match.clinic_longitude}
          neededBy={match.needed_by}
          onBooked={onChanged}
        />
      ) : (
        <Button size="sm" disabled>
          {t("donorMatches.book")}
        </Button>
      )}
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
  canBook,
  onChanged,
}: {
  request: OpenRequest;
  canBook: boolean;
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
      {canBook ? (
        <BookDialog
          resolveMatchId={async () =>
            (await respondToOpenRequest(request.request_id, "accept")).match_id
          }
          clinicLat={null}
          clinicLng={null}
          neededBy={request.needed_by}
          onBooked={onChanged}
        />
      ) : (
        <Button size="sm" disabled>
          {t("donorMatches.book")}
        </Button>
      )}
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
  const loadProfile = useCallback(() => getMyProfile(), []);
  const profile = useAsync(loadProfile);

  const reloadAll = useCallback(() => {
    matches.reload();
    open.reload();
    appts.reload();
    profile.reload();
  }, [matches, open, appts, profile]);

  // request_id -> the donor's live (scheduled) appointment for it.
  const scheduledByRequest = useMemo(() => {
    const m = new Map<number, Appointment>();
    for (const a of appts.data ?? []) {
      if (a.status === "scheduled") m.set(a.request_id, a);
    }
    return m;
  }, [appts.data]);

  // The donor can only hold one booking, and can't donate again until the
  // cooldown passes — both gray out further Book buttons (#1).
  const inCooldown = useMemo(() => {
    const last = profile.data?.last_donation_date;
    if (!last) return false;
    const end = new Date(last);
    end.setDate(end.getDate() + DONATION_COOLDOWN_DAYS);
    return end.getTime() > Date.now();
  }, [profile.data]);
  const hasBooking = scheduledByRequest.size > 0;
  const canBook = !hasBooking && !inCooldown;

  // Hide matches whose needed-by has passed unless they're already booked (#3).
  const visibleMatches =
    matches.data?.filter(
      (m) =>
        (m.status === "notified" || m.status === "accepted") &&
        (scheduledByRequest.has(m.request_id) || !isPast(m.needed_by)),
    ) ?? [];
  const bookedMatches = visibleMatches.filter((m) =>
    scheduledByRequest.has(m.request_id),
  );
  const openMatches = visibleMatches.filter(
    (m) => !scheduledByRequest.has(m.request_id),
  );
  const openRequests =
    open.data?.filter(
      (r) => !scheduledByRequest.has(r.request_id) && !isPast(r.needed_by),
    ) ?? [];

  const loading =
    matches.loading || open.loading || appts.loading || profile.loading;
  const errorMsg = matches.error ?? open.error ?? appts.error ?? profile.error;
  const isEmpty =
    !loading &&
    !errorMsg &&
    bookedMatches.length === 0 &&
    openMatches.length === 0 &&
    openRequests.length === 0;

  const notEligibleNote = hasBooking
    ? t("donorMatches.notEligibleBooking")
    : inCooldown
      ? t("donorMatches.notEligibleCooldown")
      : null;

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

      {!loading && !errorMsg && !isEmpty && (
        <div className="mt-6 space-y-3">
          {bookedMatches.map((m) => (
            <BookedCard
              key={`b-${m.id}`}
              match={m}
              appointment={scheduledByRequest.get(m.request_id)!}
              onChanged={reloadAll}
            />
          ))}

          {/* When a booking blocks new ones, explain why the buttons are greyed. */}
          {!canBook && (openMatches.length > 0 || openRequests.length > 0) && notEligibleNote && (
            <p className="text-muted-foreground text-sm" role="note">
              {notEligibleNote}
            </p>
          )}

          {openMatches.map((m) => (
            <MatchCard key={`m-${m.id}`} match={m} canBook={canBook} onChanged={reloadAll} />
          ))}
          {openRequests.map((req) => (
            <OpenRequestCard
              key={`o-${req.request_id}`}
              request={req}
              canBook={canBook}
              onChanged={reloadAll}
            />
          ))}
        </div>
      )}
    </section>
  );
}
