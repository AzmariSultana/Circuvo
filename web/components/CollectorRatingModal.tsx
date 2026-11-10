"use client";

import * as React from "react";
import { Star, X, Loader2 } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Button } from "@/components/Button";
import { ratePickup } from "@/lib/api/pickups";
import { resolveApiError } from "@/lib/apiError";
import { useTranslations } from "next-intl";

type RatingSubmitState = "idle" | "submitting" | "success" | "error";

interface CollectorRatingModalProps {
  pickupId: string;
  collectorName?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function CollectorRatingModal({ pickupId, collectorName, onClose, onSuccess }: CollectorRatingModalProps) {
  const [score, setScore] = React.useState<number>(0);
  const [hoveredScore, setHoveredScore] = React.useState<number>(0);
  const [comment, setComment] = React.useState("");
  const [submitState, setSubmitState] = React.useState<RatingSubmitState>("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const t = useTranslations("collectorRating");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (score < 1 || score > 5) {
      setErrorMsg(t("errors.selectStar"));
      return;
    }

    if (comment.length > 500) {
      setErrorMsg(tErrors("VALIDATION_MAX_LENGTH", { field: tFields("comment"), max: 500 }));
      return;
    }

    setSubmitState("submitting");
    setErrorMsg(null);

    try {
      await ratePickup(pickupId, score, comment || undefined);
      setSubmitState("success");
      onSuccess();
    } catch (err: unknown) {
      setSubmitState("error");
      setErrorMsg(resolveApiError(err, tErrors, tFields, t("errors.submitFailed")));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("title")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/60 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-neutral-0 shadow-lg border border-neutral-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100/80 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
          aria-label={t("closeAria")}
        >
          <Icon icon={X} size="sm" />
        </button>

        {submitState === "success" ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-success-50 text-success-700">
              <Icon icon={Star} className="h-8 w-8 fill-current" />
            </div>
            <h3 className="text-h3 text-neutral-900 mb-2">{t("successTitle")}</h3>
            <p className="text-body text-neutral-600 mb-8">
              {t("successMessage")}
            </p>
            <Button onClick={onClose}>{t("close")}</Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col p-6 sm:p-8">
            <h2 className="text-h2 text-neutral-900 mb-2">{t("title")}</h2>
            <p className="text-body text-neutral-600 mb-8">
              {collectorName ? (
                t.rich("subtitleNamed", {
                  name: () => <strong>{collectorName}</strong>
                })
              ) : (
                t("subtitle")
              )}
            </p>

            <div className="flex justify-center gap-2 mb-8" onMouseLeave={() => setHoveredScore(0)}>
              {[1, 2, 3, 4, 5].map((star) => {
                const isFilled = (hoveredScore || score) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-pressed={score === star}
                    onClick={() => setScore(star)}
                    onMouseEnter={() => setHoveredScore(star)}
                    className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-md p-1.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                    aria-label={t("starAria", { star })}
                  >
                    <Star 
                      className={`h-10 w-10 sm:h-12 sm:w-12 transition-colors ${
                        isFilled 
                          ? "fill-primary-500 text-primary-500" 
                          : "fill-transparent text-neutral-300"
                      }`} 
                    />
                  </button>
                );
              })}
            </div>

            <div className="mb-8">
              <label htmlFor="comment" className="block text-body-sm font-medium text-neutral-700 mb-2">
                {t("commentLabel")}
              </label>
              <textarea
                id="comment"
                rows={3}
                className="w-full rounded-md border border-neutral-300 px-4 py-3 text-body focus:border-role-user-500 focus:outline-none focus:ring-1 focus:ring-role-user-500"
                placeholder={t("commentPlaceholder")}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={500}
                disabled={submitState === "submitting"}
              />
              <div className="mt-1 flex justify-end">
                <span className="text-sm text-neutral-600">{comment.length}/500</span>
              </div>
            </div>

            {errorMsg && (
              <div className="mb-6">
                <ErrorBanner>{errorMsg}</ErrorBanner>
              </div>
            )}

            <Button
              type="submit"
              disabled={score === 0 || submitState === "submitting"}
              className="w-full"
            >
              {submitState === "submitting" ? (
                <>
                  <Icon icon={Loader2} className="mr-2 animate-spin" />
                  {t("submitting")}
                </>
              ) : (
                t("submitRating")
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
