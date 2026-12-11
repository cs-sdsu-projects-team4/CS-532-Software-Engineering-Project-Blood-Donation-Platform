import { useState } from "react";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface BaseProps {
  value: Date | null;
  onChange: (value: Date | null) => void;
  placeholder?: string;
  id?: string;
  /** Earliest selectable day (days before are disabled). */
  minDate?: Date;
  /** Latest selectable day (days after are disabled). */
  maxDate?: Date;
}

// Builds react-day-picker `disabled` matchers from an optional min/max range so
// the calendar can't offer out-of-range days (e.g. a time past needed_by, #1).
function disabledRange(minDate?: Date, maxDate?: Date) {
  const matchers: ({ before: Date } | { after: Date })[] = [];
  if (minDate) matchers.push({ before: minDate });
  if (maxDate) matchers.push({ after: maxDate });
  return matchers.length > 0 ? matchers : undefined;
}

/** A date-only picker: opens a calendar popover, no time. */
export function DatePicker({
  value,
  onChange,
  placeholder,
  id,
  minDate,
  maxDate,
}: BaseProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-start gap-2 font-normal",
            !value && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="size-4" />
          {value ? format(value, "PPP") : (placeholder ?? t("datepicker.pickDate"))}
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <Calendar
          mode="single"
          selected={value ?? undefined}
          onSelect={(d) => {
            onChange(d ?? null);
            setOpen(false);
          }}
          disabled={disabledRange(minDate, maxDate)}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

/** A date + time picker: calendar popover plus a time field. */
export function DateTimePicker({
  value,
  onChange,
  placeholder,
  id,
  minDate,
  maxDate,
}: BaseProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  function handleDate(d: Date | undefined) {
    if (!d) {
      onChange(null);
      return;
    }
    const hours = value ? value.getHours() : 9;
    const minutes = value ? value.getMinutes() : 0;
    const next = new Date(d);
    next.setHours(hours, minutes, 0, 0);
    onChange(next);
  }

  function handleTime(e: React.ChangeEvent<HTMLInputElement>) {
    const [h, m] = e.target.value.split(":").map(Number);
    const base = value ?? new Date();
    const next = new Date(base);
    next.setHours(h || 0, m || 0, 0, 0);
    onChange(next);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-start gap-2 font-normal",
            !value && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="size-4" />
          {value
            ? format(value, "PPp")
            : (placeholder ?? t("datepicker.pickDateTime"))}
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <Calendar
          mode="single"
          selected={value ?? undefined}
          onSelect={handleDate}
          disabled={disabledRange(minDate, maxDate)}
          autoFocus
        />
        <div className="mt-3 flex items-center gap-2 border-t pt-3">
          <Clock className="text-muted-foreground size-4" />
          <Input
            type="time"
            value={value ? format(value, "HH:mm") : "09:00"}
            onChange={handleTime}
            className="w-auto"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
