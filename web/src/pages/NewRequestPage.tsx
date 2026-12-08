import { useTranslation } from "react-i18next";

import RequestForm from "../components/RequestForm";
import { createRequest } from "../lib/requests-api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NewRequestPage() {
  const { t } = useTranslation();
  return (
    <section className="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{t("newRequest.title")}</CardTitle>
          <CardDescription>{t("newRequest.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <RequestForm
            submitLabel={t("newRequest.submit")}
            submittingLabel={t("newRequest.submitting")}
            onSubmit={createRequest}
          />
        </CardContent>
      </Card>
    </section>
  );
}
