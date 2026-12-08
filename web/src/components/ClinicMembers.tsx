import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import AddMemberForm from "./AddMemberForm";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { listClinicMembers } from "../lib/admin-api";
import type { Role } from "../types/auth";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ClinicMembers({ clinicId }: { clinicId: number }) {
  const load = useCallback(() => listClinicMembers(clinicId), [clinicId]);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{t("clinicDetail.staff")}</h2>

      {loading && (
        <p className="text-muted-foreground mt-3 text-sm" role="status">
          {t("common.loading")}
        </p>
      )}

      {error && !loading && (
        <div className="bg-destructive/10 text-destructive mt-3 rounded-md px-4 py-3 text-sm">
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
        <p className="text-muted-foreground mt-3 text-sm">
          {t("clinicDetail.staffEmpty")}
        </p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-3 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("clinicDetail.col.name")}</TableHead>
                <TableHead>{t("clinicDetail.col.email")}</TableHead>
                <TableHead>{t("clinicDetail.col.role")}</TableHead>
                <TableHead>{t("clinicDetail.col.added")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">
                    {member.full_name}
                  </TableCell>
                  <TableCell>
                    <a
                      href={`mailto:${member.email}`}
                      className="text-primary hover:underline"
                    >
                      {member.email}
                    </a>
                  </TableCell>
                  <TableCell>{t(`roles.${member.role as Role}`)}</TableCell>
                  <TableCell>{formatDateTime(member.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <AddMemberForm clinicId={clinicId} onCreated={reload} />
    </section>
  );
}
