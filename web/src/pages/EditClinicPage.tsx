import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import ClinicForm from "../components/ClinicForm";
import { ErrorState, Loading } from "@/components/states";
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

      {loading && <Loading />}

      {error && !loading && <ErrorState message={error} onRetry={reload} />}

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
