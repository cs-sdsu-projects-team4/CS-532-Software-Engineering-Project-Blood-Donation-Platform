import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import RequestForm from "../components/RequestForm";
import { ErrorState, Loading } from "@/components/states";
import { useAsync } from "../hooks/useAsync";
import { getRequest, updateRequest } from "../lib/requests-api";
import type { CreateRequestInput } from "../types/request";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function EditRequestPage() {
  const { id } = useParams();
  const requestId = Number(id);
  const { t } = useTranslation();

  const load = useCallback(() => getRequest(requestId), [requestId]);
  const { data: req, error, loading, reload } = useAsync(load);

  const onSubmit = useCallback(
    (input: CreateRequestInput) => updateRequest(requestId, input),
    [requestId],
  );

  return (
    <section className="max-w-lg">
      <Link
        to={`/requests/${requestId}`}
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("common.back")}
      </Link>

      {loading && <Loading />}

      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && req && (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{t("editRequest.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <RequestForm
              initial={req}
              submitLabel={t("editRequest.submit")}
              submittingLabel={t("editRequest.submitting")}
              onSubmit={onSubmit}
            />
          </CardContent>
        </Card>
      )}
    </section>
  );
}
