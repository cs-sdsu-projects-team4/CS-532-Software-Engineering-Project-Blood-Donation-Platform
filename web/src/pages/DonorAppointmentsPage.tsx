import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import AppointmentStatusBadge from "../components/AppointmentStatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { cancelMyAppointment, listMyAppointments } from "../lib/donor-api";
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

export default function DonorAppointmentsPage() {
  const load = useCallback(() => listMyAppointments(), []);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("donorAppointments.title")}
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
        <p className="text-muted-foreground mt-6">
          {t("donorAppointments.empty")}
        </p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("donorAppointments.col.scheduled")}</TableHead>
                <TableHead>{t("donorAppointments.col.status")}</TableHead>
                <TableHead>{t("donorAppointments.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((appt) => (
                <TableRow
                  key={appt.id}
                  onClick={() => navigate(`/donor/appointments/${appt.id}`)}
                  className="cursor-pointer"
                >
                  <TableCell>{formatDateTime(appt.scheduled_at)}</TableCell>
                  <TableCell>
                    <AppointmentStatusBadge status={appt.status} />
                  </TableCell>
                  {/* Stop row-navigation when interacting with the actions. */}
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {appt.status === "scheduled" ? (
                      <ConfirmDialog
                        trigger={
                          <Button variant="outline" size="sm">
                            {t("donorAppointments.cancel")}
                          </Button>
                        }
                        title={t("donorAppointments.cancelTitle")}
                        description={t("donorAppointments.cancelBody")}
                        confirmLabel={t("donorAppointments.cancel")}
                        destructive
                        onConfirm={async () => {
                          await cancelMyAppointment(appt.id);
                          reload();
                        }}
                      />
                    ) : (
                      <span className="text-muted-foreground text-xs">
                        {t("common.none")}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}
