import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("notFound.title")}
      </h1>
      <p className="text-muted-foreground mt-2">
        {t("notFound.body")}{" "}
        <Link to="/" className="text-primary hover:underline">
          {t("notFound.back")}
        </Link>
        .
      </p>
    </section>
  );
}
