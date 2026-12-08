import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

import ConfirmDialog from "../components/ConfirmDialog";
import { DateTimePicker } from "../components/DateTimePicker";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { getAvailability, putAvailability } from "../lib/availability-api";
import { createSlot, deleteSlot, listClinicSlots } from "../lib/slots-api";
import {
  BOOKING_MODES,
  type Availability,
  type BookingMode,
  type ClinicHour,
} from "../types/availability";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function minToHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function hhmmToMin(v: string): number {
  const [h, m] = v.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

interface DayRow {
  enabled: boolean;
  opens: string;
  closes: string;
}

function SlotsManager() {
  const load = useCallback(() => listClinicSlots(), []);
  const { data, loading, error, reload } = useAsync(load);
  const { t } = useTranslation();
  const [newSlot, setNewSlot] = useState<Date | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  async function add() {
    if (!newSlot) return;
    setAdding(true);
    setAddError(null);
    try {
      await createSlot(newSlot.toISOString());
      setNewSlot(null);
      reload();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <DateTimePicker value={newSlot} onChange={setNewSlot} />
        </div>
        <Button onClick={add} disabled={adding || !newSlot}>
          {adding ? t("slots.adding") : t("slots.add")}
        </Button>
        {addError && <span role="alert" className="text-destructive text-sm">{addError}</span>}
      </div>

      {loading && <p className="text-muted-foreground mt-4 text-sm">{t("common.loading")}</p>}
      {error && <p className="text-destructive mt-4 text-sm">{error}</p>}
      {!loading && !error && data && data.length === 0 && (
        <p className="text-muted-foreground mt-4 text-sm">{t("slots.empty")}</p>
      )}
      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-4 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("slots.col.time")}</TableHead>
                <TableHead>{t("slots.col.status")}</TableHead>
                <TableHead>{t("slots.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((slot) => (
                <TableRow key={slot.id}>
                  <TableCell>{formatDateTime(slot.starts_at)}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        slot.booked
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }
                    >
                      {slot.booked ? t("slots.booked") : t("slots.open")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {slot.booked ? (
                      <span className="text-muted-foreground text-xs">{t("common.none")}</span>
                    ) : (
                      <ConfirmDialog
                        trigger={<Button variant="ghost" size="sm">{t("common.delete")}</Button>}
                        title={t("slots.deleteTitle")}
                        description={t("slots.deleteBody")}
                        confirmLabel={t("common.delete")}
                        destructive
                        onConfirm={async () => {
                          await deleteSlot(slot.id);
                          reload();
                        }}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function AvailabilityEditor({ initial }: { initial: Availability }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<BookingMode>(initial.mode);
  const [days, setDays] = useState<DayRow[]>(() => {
    const base: DayRow[] = Array.from({ length: 7 }, () => ({
      enabled: false,
      opens: "09:00",
      closes: "17:00",
    }));
    for (const h of initial.hours) {
      base[h.weekday] = {
        enabled: true,
        opens: minToHHMM(h.opens_minute),
        closes: minToHHMM(h.closes_minute),
      };
    }
    return base;
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function setDay(i: number, patch: Partial<DayRow>) {
    setDays((d) => d.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    setError(null);
    const hours: ClinicHour[] =
      mode === "recurring"
        ? days
            .map((d, weekday) => ({ d, weekday }))
            .filter(({ d }) => d.enabled)
            .map(({ d, weekday }) => ({
              weekday,
              opens_minute: hhmmToMin(d.opens),
              closes_minute: hhmmToMin(d.closes),
            }))
        : [];
    // Guard: enabled days must have open < close.
    if (hours.some((h) => h.closes_minute <= h.opens_minute)) {
      setError(t("availability.badHours"));
      setSaving(false);
      return;
    }
    try {
      await putAvailability(mode, hours);
      setMessage(t("availability.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("availability.modeTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>
          )}
          {error && (
            <p role="alert" className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="mode">{t("availability.mode")}</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as BookingMode)}>
              <SelectTrigger id="mode" className="w-full sm:w-80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BOOKING_MODES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {t(`availability.modes.${m}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-muted-foreground text-xs">
              {t(`availability.modeHelp.${mode}`)}
            </p>
          </div>

          {mode === "recurring" && (
            <div className="space-y-2">
              <Label>{t("availability.hours")}</Label>
              <div className="divide-border divide-y rounded-md border">
                {days.map((day, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-3 px-3 py-2">
                    <label className="flex w-32 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={day.enabled}
                        onChange={(e) => setDay(i, { enabled: e.target.checked })}
                        className="accent-primary size-4"
                      />
                      {t(`availability.day.${i}`)}
                    </label>
                    {day.enabled && (
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          value={day.opens}
                          onChange={(e) => setDay(i, { opens: e.target.value })}
                          className="w-auto"
                        />
                        <span className="text-muted-foreground">–</span>
                        <Input
                          type="time"
                          value={day.closes}
                          onChange={(e) => setDay(i, { closes: e.target.value })}
                          className="w-auto"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button onClick={save} disabled={saving}>
            {saving ? t("availability.saving") : t("availability.save")}
          </Button>
        </CardContent>
      </Card>

      {mode === "slots" && <SlotsManager />}
    </>
  );
}

export default function ClinicSlotsPage() {
  const load = useCallback(() => getAvailability(), []);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">{t("availability.title")}</h1>
      <p className="text-muted-foreground mt-1 text-sm">{t("availability.subtitle")}</p>

      <div className="mt-6">
        {loading && <p className="text-muted-foreground" role="status">{t("common.loading")}</p>}
        {error && !loading && (
          <div className="bg-destructive/10 text-destructive rounded-md px-4 py-3 text-sm">
            {error}{" "}
            <button type="button" onClick={reload} className="font-medium underline hover:no-underline">
              {t("common.retry")}
            </button>
          </div>
        )}
        {!loading && !error && data && <AvailabilityEditor initial={data} />}
      </div>
    </section>
  );
}
