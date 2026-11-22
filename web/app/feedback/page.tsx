"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { publicEnv } from "@/lib/env";
import { landingType } from "@/components/landingType";

type WillUseOption = "YES" | "NO" | "MAYBE";

export default function FeedbackPage() {
  const t = useTranslations("feedback");

  const [willUse, setWillUse] = useState<"YES" | "NO" | "MAYBE" | null>(null);
  const [helpInRealLife, setHelpInRealLife] = useState<number | null>(null);
  const [positiveImpact, setPositiveImpact] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState("");
  const [dislikes, setDislikes] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!willUse || !helpInRealLife || !positiveImpact || !rating) {
      setError(t("validationRequired"));
      return;
    }
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          willUse,
          helpInRealLife,
          positiveImpact,
          suggestions,
          dislikes,
          rating,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to submit feedback");
      }

      setIsSuccess(true);
    } catch {
      setError(t("submitError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className={`mb-2 ${landingType.sectionTitle}`}>{t("successMessage")}</h2>
          <p className={`mb-6 ${landingType.sectionSubtitle}`}>{t("pageDescription")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="flex justify-end px-6 pt-5 sm:px-10">
          <LanguageSwitcher />
        </div>
        <div className="px-6 pb-8 pt-2 sm:px-10 sm:pb-10">
          <div className="text-center mb-10">
            <h1 className={landingType.sectionTitle}>{t("pageTitle")}</h1>
            <p className={`mt-2 ${landingType.sectionSubtitle}`}>{t("pageDescription")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div role="alert" className="bg-red-50 text-red-700 p-4 rounded-xl text-[15px] font-medium text-center">
                {error}
              </div>
            )}

            {/* Will Use? */}
            <div>
              <label className="block text-base font-semibold text-neutral-900 mb-4">
                {t("willUse")} <span className="text-red-600">*</span>
              </label>
              <div className="flex flex-wrap gap-3">
                {(["YES", "NO", "MAYBE"] as const).map((opt: WillUseOption) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={willUse === opt}
                    onClick={() => setWillUse(opt)}
                    className={cn(
                      "min-h-[48px] flex-1 min-w-[90px] py-3 px-4 rounded-xl border-2 transition-all font-medium text-[15px]",
                      willUse === opt
                        ? "border-primary-600 bg-primary-50 text-primary-800"
                        : "border-neutral-200 hover:border-neutral-300 text-neutral-700"
                    )}
                  >
                    {t(`options.${opt.toLowerCase()}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Help in real life? */}
            <div>
              <label className="block text-base font-semibold text-neutral-900 mb-4">
                {t("helpInRealLife")} <span className="text-red-600">*</span>
              </label>
              <div className="flex justify-between items-center gap-1 bg-neutral-50 p-2 rounded-xl">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={helpInRealLife === val}
                    onClick={() => setHelpInRealLife(val)}
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold transition-all",
                      helpInRealLife === val
                        ? "bg-primary-700 text-white shadow-md"
                        : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100"
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-[14px] text-neutral-600 mt-2 px-2">
                <span>{t("notAtAll")}</span>
                <span>{t("veryMuch")}</span>
              </div>
            </div>

            {/* Positive Impact? */}
            <div>
              <label className="block text-base font-semibold text-neutral-900 mb-4">
                {t("positiveImpact")} <span className="text-red-600">*</span>
              </label>
              <div className="flex justify-between items-center gap-1 bg-neutral-50 p-2 rounded-xl">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={positiveImpact === val}
                    onClick={() => setPositiveImpact(val)}
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold transition-all",
                      positiveImpact === val
                        ? "bg-primary-700 text-white shadow-md"
                        : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100"
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-[14px] text-neutral-600 mt-2 px-2">
                <span>{t("noImpact")}</span>
                <span>{t("hugeImpact")}</span>
              </div>
            </div>

            {/* Rating */}
            <div className="pt-4 border-t border-neutral-100">
              <label className="block text-base font-semibold text-neutral-900 mb-4 text-center">
                {t("rating")} <span className="text-red-600">*</span>
              </label>
              <div className="flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    aria-label={`${val} / 5`}
                    aria-pressed={rating === val}
                    onMouseEnter={() => setHoverRating(val)}
                    onMouseLeave={() => setHoverRating(null)}
                    onClick={() => setRating(val)}
                    className="flex h-12 w-12 items-center justify-center rounded-lg transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  >
                    <Star
                      className={cn(
                        "w-9 h-9",
                        (hoverRating !== null ? val <= hoverRating : val <= (rating || 0))
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-neutral-300"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Suggestions */}
            <div>
              <label htmlFor="feedback-suggestions" className="block text-[15px] font-medium text-neutral-800 mb-2">
                {t("suggestions")}
              </label>
              <textarea
                id="feedback-suggestions"
                value={suggestions}
                onChange={(e) => setSuggestions(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-[15px] focus:border-primary-500 focus:ring-primary-500 shadow-sm"
                placeholder={t("suggestionsPlaceholder")}
              />
            </div>

            {/* Dislikes */}
            <div>
              <label htmlFor="feedback-dislikes" className="block text-[15px] font-medium text-neutral-800 mb-2">
                {t("dislikes")}
              </label>
              <textarea
                id="feedback-dislikes"
                value={dislikes}
                onChange={(e) => setDislikes(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-[15px] focus:border-primary-500 focus:ring-primary-500 shadow-sm"
                placeholder={t("dislikesPlaceholder")}
              />
            </div>

            <Button
              type="submit"
              size="xl"
              className="w-full mt-6"
              disabled={isSubmitting}
            >
              {isSubmitting ? t("submitting") : t("submit")}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
