"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { PillRadioGroup } from "@/components/PillRadioGroup";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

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
      setError("Please fill out all required fields.");
      return;
    }
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/feedback`, {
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
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-neutral-900 mb-2">{t("successMessage")}</h2>
          <p className="text-neutral-500 mb-6">{t("pageDescription")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden relative">
        <div className="absolute top-4 right-4">
          <LanguageSwitcher />
        </div>
        <div className="px-6 py-8 sm:p-10">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-extrabold text-neutral-900">{t("pageTitle")}</h1>
            <p className="mt-2 text-lg text-neutral-600">{t("pageDescription")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-medium text-center">
                {error}
              </div>
            )}

            {/* Will Use? */}
            <div>
              <label className="block text-base font-semibold text-neutral-900 mb-4">
                {t("willUse")} <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-3">
                {["YES", "NO", "MAYBE"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={willUse === opt}
                    onClick={() => setWillUse(opt as any)}
                    className={cn(
                      "flex-1 py-3 px-4 rounded-xl border-2 transition-all font-medium",
                      willUse === opt
                        ? "border-primary-600 bg-primary-50 text-primary-700"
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
                {t("helpInRealLife")} <span className="text-red-500">*</span>
              </label>
              <div className="flex justify-between items-center bg-neutral-50 p-2 rounded-xl">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={helpInRealLife === val}
                    onClick={() => setHelpInRealLife(val)}
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold transition-all",
                      helpInRealLife === val
                        ? "bg-primary-600 text-white shadow-md"
                        : "bg-white text-neutral-500 border border-neutral-200 hover:bg-neutral-100"
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-xs text-neutral-500 mt-2 px-2">
                <span>Not at all</span>
                <span>Very much</span>
              </div>
            </div>

            {/* Positive Impact? */}
            <div>
              <label className="block text-base font-semibold text-neutral-900 mb-4">
                {t("positiveImpact")} <span className="text-red-500">*</span>
              </label>
              <div className="flex justify-between items-center bg-neutral-50 p-2 rounded-xl">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={positiveImpact === val}
                    onClick={() => setPositiveImpact(val)}
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold transition-all",
                      positiveImpact === val
                        ? "bg-primary-600 text-white shadow-md"
                        : "bg-white text-neutral-500 border border-neutral-200 hover:bg-neutral-100"
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-xs text-neutral-500 mt-2 px-2">
                <span>No impact</span>
                <span>Huge impact</span>
              </div>
            </div>

            {/* Rating */}
            <div className="pt-4 border-t border-neutral-100">
              <label className="block text-base font-semibold text-neutral-900 mb-4 text-center">
                {t("rating")} <span className="text-red-500">*</span>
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
                    className="p-1 transition-transform hover:scale-110 focus:outline-none"
                  >
                    <Star
                      className={cn(
                        "w-10 h-10",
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
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                {t("suggestions")}
              </label>
              <textarea
                value={suggestions}
                onChange={(e) => setSuggestions(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm focus:border-primary-500 focus:ring-primary-500 shadow-sm"
                placeholder="Share your ideas..."
              />
            </div>

            {/* Dislikes */}
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                {t("dislikes")}
              </label>
              <textarea
                value={dislikes}
                onChange={(e) => setDislikes(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm focus:border-primary-500 focus:ring-primary-500 shadow-sm"
                placeholder="What could be better?"
              />
            </div>

            <Button
              type="submit"
              className="w-full py-4 text-lg mt-6"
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
