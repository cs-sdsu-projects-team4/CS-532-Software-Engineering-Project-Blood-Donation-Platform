import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Pagination } from "@/components/Pagination";
import { usePagedList } from "../hooks/usePagedList";
import { formatDateTime } from "../lib/format";
import { listClinics } from "../lib/admin-api";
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

export default function ClinicsPage() {
  const { data, error, loading, reload, page, hasPrev, hasNext, next, prev } =
    usePagedList(listClinics);
  const { t } = useTranslation();

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("clinics.title")}
        </h1>
        <Button asChild>
          <Link to="/admin/clinics/new">
            <Plus className="size-4" />
            {t("clinics.new")}
          </Link>
        </Button>
      </div>

      {loading && <Loading />}

      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && data && data.length === 0 && (
        <EmptyState message={t("clinics.empty")} />
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("clinics.col.id")}</TableHead>
                <TableHead>{t("clinics.col.name")}</TableHead>
                <TableHead>{t("clinics.col.contact")}</TableHead>
                <TableHead>{t("clinics.col.address")}</TableHead>
                <TableHead>{t("clinics.col.created")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((clinic) => (
                <TableRow key={clinic.id}>
                  <TableCell>
                    <Link
                      to={`/admin/clinics/${clinic.id}`}
                      className="text-primary font-medium hover:underline"
                    >
                      #{clinic.id}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">{clinic.name}</TableCell>
                  <TableCell>{clinic.contact_email ?? t("common.none")}</TableCell>
                  <TableCell>{clinic.address ?? t("common.none")}</TableCell>
                  <TableCell>{formatDateTime(clinic.created_at)}</TableCell>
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
