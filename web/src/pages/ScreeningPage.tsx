import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";
import { useAsync } from "../hooks/useAsync";
import { getScreeningQuestions, submitScreening } from "../lib/donor-api";
import type { ScreeningResult } from "../types/donor";
import { BLOOD_TYPES } from "../types/request";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ScreeningPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  // OAuth signups arrive with no phone; collect it here as part of onboarding.
  const needsPhone = !user?.phone;

  const loadQuestions = useCallback(() => getScreeningQuestions(), []);
  const { data: questions, error, loading, reload } = useAsync(loadQuestions);

  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [bloodType, setBloodType] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<ScreeningResult | null>(null);

  const allAnswered =
    questions != null &&
    bloodType !== "" &&
    (!needsPhone || phone.trim() !== "") &&
    questions.every((q) => q.id in answers);

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitScreening(
        answers,
        bloodType,
        needsPhone ? phone.trim() : undefined,
      );
      // Completing screening finishes onboarding — refresh so the gate releases.
      await refreshUser();
      setResult(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{t("screening.title")}</CardTitle>
          <CardDescription>{t("screening.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading && (
            <p className="text-muted-foreground" role="status">
              {t("common.loading")}
            </p>
          )}

          {error && !loading && (
            <div className="bg-destructive/10 text-destructive rounded-md px-4 py-3 text-sm">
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

          {result ? (
            <>
              <div
                className={
                  result.has_flags
                    ? "rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                    : "rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                }
              >
                {result.guidance}
              </div>
              <Button onClick={() => navigate("/", { replace: true })}>
                {t("screening.continue")}
              </Button>
            </>
          ) : (
            questions && (
              <>
                {needsPhone && (
                  <div className="space-y-2">
                    <Label htmlFor="phone">{t("screening.phone")}</Label>
                    <Input
                      id="phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="sm:w-64"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="bloodType">{t("screening.bloodType")}</Label>
                  <Select value={bloodType} onValueChange={setBloodType}>
                    <SelectTrigger id="bloodType" className="w-full sm:w-64">
                      <SelectValue placeholder={t("screening.pickBlood")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">
                        {t("screening.bloodUnknown")}
                      </SelectItem>
                      {BLOOD_TYPES.map((bt) => (
                        <SelectItem key={bt} value={bt}>
                          {bt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <ul className="divide-border divide-y">
                  {questions.map((q) => (
                    <li
                      key={q.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <span className="text-sm">{q.prompt}</span>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={answers[q.id] === true ? "default" : "outline"}
                          onClick={() =>
                            setAnswers((a) => ({ ...a, [q.id]: true }))
                          }
                        >
                          {t("screening.yes")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={answers[q.id] === false ? "default" : "outline"}
                          onClick={() =>
                            setAnswers((a) => ({ ...a, [q.id]: false }))
                          }
                        >
                          {t("screening.no")}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>

                {submitError && (
                  <p
                    role="alert"
                    className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm"
                  >
                    {submitError}
                  </p>
                )}

                <p className="text-muted-foreground text-xs">
                  {t("screening.disclaimer")}
                </p>

                <Button
                  onClick={handleSubmit}
                  disabled={!allAnswered || submitting}
                >
                  {submitting ? t("screening.submitting") : t("screening.submit")}
                </Button>
              </>
            )
          )}
        </CardContent>
      </Card>
    </section>
  );
}
