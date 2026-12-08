import { useCallback, useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import AddMemberForm from "./AddMemberForm";
import ConfirmDialog from "./ConfirmDialog";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  listClinicMembers,
  removeClinicMember,
  updateClinicMemberRole,
} from "../lib/admin-api";
import {
  STAFF_ROLES,
  type ClinicMember,
  type StaffRole,
} from "../types/clinic";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function MemberRow({
  clinicId,
  member,
  onChanged,
}: {
  clinicId: number;
  member: ClinicMember;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changeRole(role: StaffRole) {
    if (role === member.role) return;
    setBusy(true);
    setError(null);
    try {
      await updateClinicMemberRole(clinicId, member.user_id, role);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
      setBusy(false);
    }
  }

  return (
    <TableRow>
      <TableCell className="font-medium">{member.full_name}</TableCell>
      <TableCell>
        <a
          href={`mailto:${member.email}`}
          className="text-primary hover:underline"
        >
          {member.email}
        </a>
      </TableCell>
      <TableCell>
        <Select
          value={member.role as StaffRole}
          onValueChange={(v) => changeRole(v as StaffRole)}
          disabled={busy}
        >
          <SelectTrigger size="sm" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STAFF_ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {t(`roles.${r}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {error && (
          <span role="alert" className="text-destructive mt-1 block text-xs">
            {error}
          </span>
        )}
      </TableCell>
      <TableCell>{formatDateTime(member.created_at)}</TableCell>
      <TableCell>
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="sm" disabled={busy}>
              <Trash2 className="size-4" />
              <span className="sr-only">{t("clinicDetail.removeStaff")}</span>
            </Button>
          }
          title={t("clinicDetail.removeTitle")}
          description={t("clinicDetail.removeBody", { name: member.full_name })}
          confirmLabel={t("clinicDetail.removeStaff")}
          destructive
          onConfirm={async () => {
            await removeClinicMember(clinicId, member.user_id);
            onChanged();
          }}
        />
      </TableCell>
    </TableRow>
  );
}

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
                <TableHead>{t("clinicDetail.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((member) => (
                <MemberRow
                  key={member.id}
                  clinicId={clinicId}
                  member={member}
                  onChanged={reload}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <AddMemberForm clinicId={clinicId} onCreated={reload} />
    </section>
  );
}
