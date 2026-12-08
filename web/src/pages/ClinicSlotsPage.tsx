import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

import ConfirmDialog from "../components/ConfirmDialog";
import { DateTimePicker } from "../components/DateTimePicker";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { createSlot, deleteSlot, listClinicSlots } from "../lib/slots-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ClinicSlotsPage() {
  const load = useCallback(() => listClinicSlots(), []);
  const { data, error, loading, reload } = useAsync(load);
  const { t } = useTranslation();

  const [newSlot, setNewSlot] = useState<Date | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  async function add() {
    if (!newSlot) return;
    setAdding(true);
    setAddError(null);
    try {
      await createSlot(newSlot.toISOString());
      setNewSlot(null);
      reload();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setAdding(false);
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("slots.title")}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">{t("slots.subtitle")}</p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">{t("slots.addTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <DateTimePicker value={newSlot} onChange={setNewSlot} />
          </div>
          <Button onClick={add} disabled={adding || !newSlot}>
            {adding ? t("slots.adding") : t("slots.add")}
          </Button>
          {addError && (
            <span role="alert" className="text-destructive text-sm">
              {addError}
            </span>
          )}
        </CardContent>
      </Card>

      {loading && (
        <p className="text-muted-foreground mt-6" role="status">
          {t("common.loading")}
        </p>
      )}

      {error && !loading && (
        <div className="bg-destructive/10 text-destructive mt-6 rounded-md px-4 py-3 text-sm">
          {error}{" "}
          <button type="button" onClick={reload} className="font-medium underline hover:no-underline">
            {t("common.retry")}
          </button>
        </div>
      )}

      {!loading && !error && data && data.length === 0 && (
        <p className="text-muted-foreground mt-6">{t("slots.empty")}</p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <Card className="mt-6 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("slots.col.time")}</TableHead>
                <TableHead>{t("slots.col.status")}</TableHead>
                <TableHead>{t("slots.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((slot) => (
                <TableRow key={slot.id}>
                  <TableCell>{formatDateTime(slot.starts_at)}</TableCell>
                  <TableCell>
                    {slot.booked ? (
                      <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700">
                        {t("slots.booked")}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                        {t("slots.open")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {slot.booked ? (
                      <span className="text-muted-foreground text-xs">
                        {t("common.none")}
                      </span>
                    ) : (
                      <ConfirmDialog
                        trigger={
                          <Button variant="ghost" size="sm">
                            {t("common.delete")}
                          </Button>
                        }
                        title={t("slots.deleteTitle")}
                        description={t("slots.deleteBody")}
                        confirmLabel={t("common.delete")}
                        destructive
                        onConfirm={async () => {
                          await deleteSlot(slot.id);
                          reload();
                        }}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}
