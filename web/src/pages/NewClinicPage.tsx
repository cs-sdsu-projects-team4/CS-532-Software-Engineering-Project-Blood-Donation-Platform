import { useTranslation } from "react-i18next";

import ClinicForm from "../components/ClinicForm";
import { createClinic } from "../lib/admin-api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NewClinicPage() {
  const { t } = useTranslation();
  return (
    <section className="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{t("newClinic.title")}</CardTitle>
          <CardDescription>{t("newClinic.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ClinicForm
            submitLabel={t("newClinic.submit")}
            submittingLabel={t("newClinic.submitting")}
            onSubmit={createClinic}
          />
        </CardContent>
      </Card>
    </section>
  );
}
