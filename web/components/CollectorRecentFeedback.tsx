"use client";

import * as React from "react";
import { ChevronRight, MessageSquare, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Modal } from "@/components/Modal";
import { getMyRatings, type CollectorRating } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";

export function CollectorRecentFeedback() {
  const t = useTranslations("collectorRatings");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const shortDateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        month: "short",
        day: "numeric",
        timeZone: "Asia/Dhaka",
      }),
    [intlLocale],
  );
  const fullDateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      }),
    [intlLocale],
  );

  const [allRatings, setAllRatings] = React.useState<CollectorRating[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = React.useState(false);

  const fetchRatings = React.useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    return getMyRatings()
      .then((res) => {
        const withComments = res.ratings.filter((r) => r.comment && r.comment.trim() !== "");
        setAllRatings(withComments);
      })
      .catch((err: unknown) => {
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadFailed")));
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    void fetchRatings();
  }, [fetchRatings]);

  if (isLoading) {
    return (
      <section
        aria-label={t("loadingReviews")}
        className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
      >
        <div className="border-b border-neutral-200 px-5 py-4">
          <div className="h-5 w-40 animate-pulse rounded bg-neutral-200" />
        </div>
        <div className="divide-y divide-neutral-200">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-2 p-5 animate-pulse">
              <div className="h-4 w-24 rounded bg-neutral-200" />
              <div className="h-4 w-full rounded bg-neutral-100" />
              <div className="h-4 w-32 rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <ErrorBanner>{loadError}</ErrorBanner>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void fetchRatings()}
          className="min-h-[48px] self-start rounded-xl"
        >
          {tCommon("retry")}
        </Button>
      </section>
    );
  }

  const topRatings = allRatings.slice(0, 3);

  return (
    <>
      <section
        aria-labelledby="collector-feedback-heading"
        className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
      >
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="h-5 w-5 shrink-0 text-role-collector-700" aria-hidden="true" />
            <h2 id="collector-feedback-heading" className="font-heading text-h3 font-semibold text-neutral-900 truncate">
              {t("recentHouseholdFeedback")}
            </h2>
          </div>
          {allRatings.length > 0 && (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1 rounded-xl px-2 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50 hover:text-role-collector-900"
            >
              <span>{t("viewAllReviews")}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {topRatings.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-neutral-500">
              <MessageSquare className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-body-sm font-medium text-neutral-700">{t("noFeedbackAvailable")}</p>
            <p className="max-w-xs text-caption text-neutral-500">{t("emptyHint")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200">
            {topRatings.map((rating) => {
              const reviewerName = rating.reviewer?.fullName || t("householdUser");
              return (
                <li key={rating.id} className="px-5 py-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < rating.score
                              ? "fill-amber-400 text-amber-400"
                              : "fill-neutral-200 text-neutral-200"
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="text-caption text-neutral-500">
                      {shortDateFmt.format(new Date(rating.createdAt))}
                    </span>
                  </div>
                  <p className="text-body-sm text-neutral-800 leading-relaxed line-clamp-3">
                    &quot;{rating.comment}&quot;
                  </p>
                  <p className="mt-2 text-caption font-semibold text-neutral-700">
                    {reviewerName}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t("allHouseholdFeedback")}
      >
        <div className="flex flex-col divide-y divide-neutral-200 py-1">
          {allRatings.map((rating) => {
            const reviewerName = rating.reviewer?.fullName || t("householdUser");
            return (
              <div key={rating.id} className="py-4 first:pt-1 last:pb-1">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < rating.score
                            ? "fill-amber-400 text-amber-400"
                            : "fill-neutral-200 text-neutral-200"
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="text-caption font-medium text-neutral-500">
                    {fullDateFmt.format(new Date(rating.createdAt))}
                  </span>
                </div>
                <p className="text-body-sm text-neutral-900 leading-relaxed">
                  &quot;{rating.comment}&quot;
                </p>
                <p className="mt-2 text-caption font-semibold text-neutral-700">
                  {reviewerName}
                </p>
              </div>
            );
          })}
          {allRatings.length === 0 && (
            <div className="py-8 text-center text-body-sm text-neutral-500">
              {t("noFeedbackAvailable")}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
