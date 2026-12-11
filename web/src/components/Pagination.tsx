import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";

/**
 * Prev / page / Next control for offset-paged lists. Renders nothing when there
 * is only a single page. It's a labelled nav landmark; the page indicator is a
 * polite live region so screen readers announce page changes.
 */
export function Pagination({
  page,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: {
  page: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  if (!hasPrev && !hasNext) return null;

  return (
    <nav
      aria-label={t("pagination.label")}
      className="mt-4 flex items-center justify-between gap-2"
    >
      <Button
        variant="outline"
        size="sm"
        onClick={onPrev}
        disabled={!hasPrev}
        aria-label={t("pagination.prev")}
      >
        <ChevronLeft className="size-4" />
        {t("pagination.prev")}
      </Button>
      <span className="text-muted-foreground text-sm" aria-live="polite">
        {t("pagination.page", { page: page + 1 })}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={onNext}
        disabled={!hasNext}
        aria-label={t("pagination.next")}
      >
        {t("pagination.next")}
        <ChevronRight className="size-4" />
      </Button>
    </nav>
  );
}
