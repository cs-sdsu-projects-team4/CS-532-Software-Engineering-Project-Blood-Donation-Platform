import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import AppointmentStatusBadge from "../components/AppointmentStatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { usePagedList } from "../hooks/usePagedList";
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
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(listMyAppointments);
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("donorAppointments.title")}
      </h1>

      {loading && <Loading />}

      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("donorAppointments.empty")} />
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
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/donor/appointments/${appt.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="link"
                  aria-label={t("donorAppointments.viewDetail", {
                    time: formatDateTime(appt.scheduled_at),
                  })}
                  className="focus-visible:ring-ring cursor-pointer focus-visible:outline-none focus-visible:ring-2"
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

      {!loading && !error && (
        <Pagination
          page={page}
          hasPrev={hasPrev}
          hasNext={hasNext}
          onPrev={prev}
          onNext={next}
        />
      )}
    </section>
  );
}
