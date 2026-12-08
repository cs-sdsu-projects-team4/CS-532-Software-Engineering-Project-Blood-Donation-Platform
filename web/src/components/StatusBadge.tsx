import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import type { RequestStatus } from "../types/request";

const STYLES: Record<RequestStatus, string> = {
  pending_approval: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-green-200 bg-green-50 text-green-700",
  fulfilled: "border-blue-200 bg-blue-50 text-blue-700",
  cancelled: "border-border bg-muted text-muted-foreground",
  expired: "border-border bg-muted text-muted-foreground",
};

export default function StatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useTranslation();
  return (
    <Badge variant="outline" className={STYLES[status]}>
      {t(`requestStatus.${status}`)}
    </Badge>
  );
}
