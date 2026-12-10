import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";

/**
 * Shared loading / empty / error blocks so every page announces the same way to
 * assistive tech: loading is a polite live region, errors are assertive alerts
 * with a retry affordance, and empty states read as plain status text.
 */

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <p
      className="text-muted-foreground mt-6 text-sm"
      role="status"
      aria-live="polite"
    >
      {label ?? t("common.loading")}
    </p>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="bg-destructive/10 text-destructive mt-6 flex flex-wrap items-center gap-3 rounded-md px-4 py-3 text-sm"
    >
      <span>{message}</span>
      {onRetry && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onRetry}
          className="h-7"
        >
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border-border mt-6 flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <p className="text-muted-foreground text-sm">{message}</p>
      {action}
    </div>
  );
}
