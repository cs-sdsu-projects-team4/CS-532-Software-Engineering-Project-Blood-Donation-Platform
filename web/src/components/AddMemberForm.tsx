import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { createClinicMember } from "../lib/admin-api";
import {
  STAFF_ROLES,
  type CreateMemberInput,
  type StaffRole,
} from "../types/clinic";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AddMemberForm({
  clinicId,
  onCreated,
}: {
  clinicId: number;
  onCreated: () => void;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("clinic_employee");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const input: CreateMemberInput = {
      email: email.trim(),
      password,
      full_name: fullName.trim(),
      role,
    };
    if (phone.trim()) input.phone = phone.trim();

    try {
      await createClinicMember(clinicId, input);
      setEmail("");
      setFullName("");
      setPhone("");
      setPassword("");
      setRole("clinic_employee");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("addMember.errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="text-sm">{t("addMember.title")}</CardTitle>
        <p className="text-muted-foreground text-xs">
          {t("addMember.subtitle")}
        </p>
      </CardHeader>
      <CardContent>
        {error && (
          <p
            role="alert"
            className="bg-destructive/10 text-destructive mb-3 rounded-md px-3 py-2 text-sm"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">{t("addMember.fullName")}</Label>
              <Input
                id="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="memberEmail">{t("addMember.email")}</Label>
              <Input
                id="memberEmail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="memberPhone">
                {t("addMember.phone")}{" "}
                <span className="text-muted-foreground font-normal">
                  {t("addMember.optional")}
                </span>
              </Label>
              <Input
                id="memberPhone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="memberRole">{t("addMember.role")}</Label>
              <Select
                value={role}
                onValueChange={(v) => setRole(v as StaffRole)}
              >
                <SelectTrigger id="memberRole" className="w-full">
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
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="memberPassword">{t("addMember.password")}</Label>
              <PasswordInput
                id="memberPassword"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                {t("addMember.passwordHelp")}
              </p>
            </div>
          </div>

          <Button type="submit" disabled={submitting}>
            {submitting ? t("addMember.submitting") : t("addMember.submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
