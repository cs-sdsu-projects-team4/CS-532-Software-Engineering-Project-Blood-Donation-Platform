import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import {
  BLOOD_TYPES,
  URGENCIES,
  type BloodRequest,
  type BloodType,
  type CreateRequestInput,
  type Urgency,
} from "../types/request";
import { DateTimePicker } from "@/components/DateTimePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

/** Shared create/edit form for blood requests. `initial` prefills it for editing. */
export default function RequestForm({
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
}: {
  initial?: BloodRequest;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: CreateRequestInput) => Promise<BloodRequest>;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [bloodType, setBloodType] = useState<BloodType | "">(
    initial?.blood_type ?? "",
  );
  const [unitsNeeded, setUnitsNeeded] = useState(
    initial ? String(initial.units_needed) : "1",
  );
  const [urgency, setUrgency] = useState<Urgency>(initial?.urgency ?? "routine");
  const [radiusM, setRadiusM] = useState(
    initial ? String(initial.radius_m) : "10000",
  );
  const [neededBy, setNeededBy] = useState<Date | null>(
    initial?.needed_by ? new Date(initial.needed_by) : null,
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bloodType) {
      setError(t("newRequest.errorBloodType"));
      return;
    }
    setError(null);
    setSubmitting(true);

    const input: CreateRequestInput = {
      blood_type: bloodType,
      units_needed: Number(unitsNeeded),
      urgency,
      radius_m: Number(radiusM),
    };
    input.notes = notes.trim();
    input.needed_by = neededBy ? neededBy.toISOString() : null;

    try {
      const saved = await onSubmit(input);
      navigate(`/requests/${saved.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("newRequest.errorGeneric"));
      setSubmitting(false);
    }
  }

  return (
    <>
      {error && (
        <p
          role="alert"
          className="bg-destructive/10 text-destructive mb-4 rounded-md px-3 py-2 text-sm"
        >
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="bloodType">{t("newRequest.bloodType")}</Label>
          <Select
            value={bloodType}
            onValueChange={(v) => setBloodType(v as BloodType)}
          >
            <SelectTrigger id="bloodType" className="w-full">
              <SelectValue placeholder={t("newRequest.select")} />
            </SelectTrigger>
            <SelectContent>
              {BLOOD_TYPES.map((bt) => (
                <SelectItem key={bt} value={bt}>
                  {bt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="units">{t("newRequest.units")}</Label>
          <Input
            id="units"
            type="number"
            required
            min={1}
            max={100}
            value={unitsNeeded}
            onChange={(e) => setUnitsNeeded(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="urgency">{t("newRequest.urgency")}</Label>
          <Select value={urgency} onValueChange={(v) => setUrgency(v as Urgency)}>
            <SelectTrigger id="urgency" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {URGENCIES.map((u) => (
                <SelectItem key={u} value={u}>
                  {t(`urgency.${u}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="radius">{t("newRequest.radius")}</Label>
          <Input
            id="radius"
            type="number"
            min={1}
            max={100000}
            value={radiusM}
            onChange={(e) => setRadiusM(e.target.value)}
          />
          <p className="text-muted-foreground text-xs">
            {t("newRequest.radiusHelp")}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="neededBy">
            {t("newRequest.neededBy")}{" "}
            <span className="text-muted-foreground font-normal">
              {t("newRequest.optional")}
            </span>
          </Label>
          <DateTimePicker
            id="neededBy"
            value={neededBy}
            onChange={setNeededBy}
            minDate={new Date()}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">
            {t("newRequest.notes")}{" "}
            <span className="text-muted-foreground font-normal">
              {t("newRequest.optional")}
            </span>
          </Label>
          <Textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" disabled={submitting}>
            {submitting ? submittingLabel : submitLabel}
          </Button>
          <Button asChild variant="ghost">
            <Link to="/requests">{t("common.cancel")}</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
