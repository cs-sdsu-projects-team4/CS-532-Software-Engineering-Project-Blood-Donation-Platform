import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import ClinicForm from "../components/ClinicForm";
import { useAsync } from "../hooks/useAsync";
import { getClinic, updateClinic } from "../lib/admin-api";
import type { CreateClinicInput } from "../types/clinic";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function EditClinicPage() {
  const { id } = useParams();
  const clinicId = Number(id);
  const { t } = useTranslation();

  const load = useCallback(() => getClinic(clinicId), [clinicId]);
  const { data: clinic, error, loading, reload } = useAsync(load);

  const onSubmit = useCallback(
    (input: CreateClinicInput) => updateClinic(clinicId, input),
    [clinicId],
  );

  return (
    <section className="max-w-lg">
      <Link
        to={`/admin/clinics/${clinicId}`}
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" />
        {t("common.back")}
      </Link>

      {loading && (
        <p className="text-muted-foreground" role="status">
          {t("common.loading")}
        </p>
      )}

      {error && !loading && (
        <div className="bg-destructive/10 text-destructive rounded-md px-4 py-3 text-sm">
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

      {!loading && !error && clinic && (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{t("editClinic.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ClinicForm
              initial={clinic}
              submitLabel={t("editClinic.submit")}
              submittingLabel={t("editClinic.submitting")}
              onSubmit={onSubmit}
            />
          </CardContent>
        </Card>
      )}
    </section>
  );
}
