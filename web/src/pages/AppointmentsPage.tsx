import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import AppointmentStatusBadge from "../components/AppointmentStatusBadge";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  listClinicAppointments,
  updateAppointmentStatus,
} from "../lib/appointments-api";
import type { Appointment, AppointmentOutcome } from "../types/appointment";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const OUTCOME_ACTIONS: {
  status: AppointmentOutcome;
  variant: "default" | "secondary" | "outline";
}[] = [
  { status: "completed", variant: "default" },
  { status: "no_show", variant: "secondary" },
  { status: "cancelled", variant: "outline" },
];

function AppointmentRow({
  appt,
  onChanged,
}: {
  appt: Appointment;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();

  async function record(status: AppointmentOutcome) {
    setBusy(true);
    setError(null);
    try {
      await updateAppointmentStatus(appt.id, status);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("appointments.updateError"));
      setBusy(false);
    }
  }

  return (
    <TableRow>
      <TableCell className="font-medium">#{appt.id}</TableCell>
      <TableCell>
        <Link
          to={`/requests/${appt.request_id}`}
          className="text-primary font-medium hover:underline"
        >
          #{appt.request_id}
        </Link>
      </TableCell>
      <TableCell>{t("appointments.donor", { id: appt.donor_user_id })}</TableCell>
      <TableCell>{formatDateTime(appt.scheduled_at)}</TableCell>
      <TableCell>
        <AppointmentStatusBadge status={appt.status} />
      </TableCell>
      <TableCell>
        {appt.status === "scheduled" ? (
          <div className="flex flex-wrap items-center gap-2">
            {OUTCOME_ACTIONS.map((action) => (
              <Button
                key={action.status}
                size="sm"
                variant={action.variant}
                disabled={busy}
                onClick={() => record(action.status)}
              >
                {t(`appointments.outcome.${action.status}`)}
              </Button>
            ))}
            {error && (
              <span role="alert" className="text-destructive text-xs">
                {error}
              </span>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground text-xs">
            {t("common.none")}
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

export default function AppointmentsPage() {
  const load = useCallback(() => listClinicAppointments(), []);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("appointments.title")}
      </h1>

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
        <p className="text-muted-foreground mt-6">{t("appointments.empty")}</p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("appointments.col.id")}</TableHead>
                <TableHead>{t("appointments.col.request")}</TableHead>
                <TableHead>{t("appointments.col.donor")}</TableHead>
                <TableHead>{t("appointments.col.scheduled")}</TableHead>
                <TableHead>{t("appointments.col.status")}</TableHead>
                <TableHead>{t("appointments.col.recordOutcome")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((appt) => (
                <AppointmentRow key={appt.id} appt={appt} onChanged={reload} />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}
