import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import type { AppointmentStatus } from "../types/appointment";

const STYLES: Record<AppointmentStatus, string> = {
  scheduled: "border-amber-200 bg-amber-50 text-amber-700",
  completed: "border-green-200 bg-green-50 text-green-700",
  cancelled: "border-border bg-muted text-muted-foreground",
  no_show: "border-red-200 bg-red-50 text-red-700",
};

export default function AppointmentStatusBadge({
  status,
}: {
  status: AppointmentStatus;
}) {
  const { t } = useTranslation();
  return (
    <Badge variant="outline" className={STYLES[status]}>
      {t(`appointmentStatus.${status}`)}
    </Badge>
  );
}
