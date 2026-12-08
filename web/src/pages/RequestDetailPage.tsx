import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import MatchList from "../components/MatchList";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../auth/useAuth";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  approveRequest,
  cancelRequest,
  fulfillRequest,
  getRequest,
} from "../lib/requests-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-border/60 border-b py-3 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd className="mt-1 text-sm sm:col-span-2 sm:mt-0">{children}</dd>
    </div>
  );
}

export default function RequestDetailPage() {
  const { id } = useParams();
  const requestId = Number(id);
  const { user } = useAuth();
  const { t } = useTranslation();

  const load = useCallback(() => getRequest(requestId), [requestId]);
  const { data: req, error, loading, reload } = useAsync(load);

  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  async function runAction(
    action: () => Promise<unknown>,
    onSuccess?: (result: unknown) => string | void,
  ) {
    setActionBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const result = await action();
      const message = onSuccess?.(result);
      if (message) {
        setActionMessage(message);
      }
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("requestDetail.actionFailed"));
    } finally {
      setActionBusy(false);
    }
  }

  const canApprove =
    req?.status === "pending_approval" && user?.role === "clinic_admin";
  const canCancel =
    req?.status === "pending_approval" || req?.status === "approved";
  const canFulfill = req?.status === "approved";
  const hasActions = canApprove || canCancel || canFulfill;

  return (
    <section className="max-w-2xl">
      <Link
        to="/requests"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("requests.title")}
      </Link>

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

      {!loading && !error && req && (
        <>
          <div className="mt-4 flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {t("requestDetail.title", { id: req.id })}
            </h1>
            <StatusBadge status={req.status} />
          </div>

          <Card className="mt-6 py-2">
            <CardContent>
              <dl>
                <Field label={t("requestDetail.bloodType")}>
                  <span className="font-medium">{req.blood_type}</span>
                </Field>
                <Field label={t("requestDetail.unitsNeeded")}>
                  {req.units_needed}
                </Field>
                <Field label={t("requestDetail.urgency")}>
                  {t(`urgency.${req.urgency}`)}
                </Field>
                <Field label={t("requestDetail.searchRadius")}>
                  {req.radius_m.toLocaleString()} m
                </Field>
                <Field label={t("requestDetail.neededBy")}>
                  {formatDateTime(req.needed_by)}
                </Field>
                <Field label={t("requestDetail.notes")}>
                  {req.notes ?? t("common.none")}
                </Field>
                <Field label={t("requestDetail.location")}>
                  {req.latitude != null && req.longitude != null
                    ? `${req.latitude}, ${req.longitude}`
                    : t("requestDetail.clinicDefault")}
                </Field>
                <Field label={t("requestDetail.approved")}>
                  {req.approved_at
                    ? t("requestDetail.approvedBy", {
                        id: req.approved_by,
                        date: formatDateTime(req.approved_at),
                      })
                    : t("common.none")}
                </Field>
                <Field label={t("requestDetail.created")}>
                  {t("requestDetail.createdBy", {
                    date: formatDateTime(req.created_at),
                    id: req.created_by,
                  })}
                </Field>
                <Field label={t("requestDetail.lastUpdated")}>
                  {formatDateTime(req.updated_at)}
                </Field>
              </dl>
            </CardContent>
          </Card>

          {actionMessage && (
            <p className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
              {actionMessage}
            </p>
          )}
          {actionError && (
            <p
              role="alert"
              className="bg-destructive/10 text-destructive mt-4 rounded-md px-4 py-3 text-sm"
            >
              {actionError}
            </p>
          )}

          {hasActions && (
            <div className="mt-6 flex flex-wrap gap-3">
              {canApprove && (
                <Button
                  disabled={actionBusy}
                  onClick={() =>
                    runAction(
                      () => approveRequest(req.id),
                      (result) => {
                        const n = (result as { matched_count: number })
                          .matched_count;
                        return t("requestDetail.approvedResult", { count: n });
                      },
                    )
                  }
                >
                  {t("requestDetail.approveMatch")}
                </Button>
              )}
              {canFulfill && (
                <Button
                  variant="secondary"
                  disabled={actionBusy}
                  onClick={() =>
                    runAction(
                      () => fulfillRequest(req.id),
                      () => t("requestDetail.fulfilledMsg"),
                    )
                  }
                >
                  {t("requestDetail.markFulfilled")}
                </Button>
              )}
              {canCancel && (
                <Button
                  variant="outline"
                  disabled={actionBusy}
                  onClick={() =>
                    runAction(
                      () => cancelRequest(req.id),
                      () => t("requestDetail.cancelledMsg"),
                    )
                  }
                >
                  {t("requestDetail.cancelRequest")}
                </Button>
              )}
            </div>
          )}

          {(req.status === "approved" || req.status === "fulfilled") && (
            <MatchList requestId={req.id} />
          )}
        </>
      )}
    </section>
  );
}
