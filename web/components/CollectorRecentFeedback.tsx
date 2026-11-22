"use client";

import * as React from "react";
import { ChevronRight, MessageSquare, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Modal } from "@/components/Modal";
import { getMyRatings, type CollectorRating } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { portalType } from "@/components/portalType";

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
        className="flex flex-col overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm"
      >
        <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
          <h2 id="collector-feedback-heading" className={`${portalType.sectionTitle} truncate font-heading`}>
            {t("recentHouseholdFeedback")}
          </h2>
          {allRatings.length > 0 && (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full px-3 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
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
          <ul className="divide-y divide-neutral-100 px-5 sm:px-6">
            {topRatings.map((rating) => (
              <ReviewRow
                key={rating.id}
                name={rating.reviewer?.fullName || t("householdUser")}
                date={shortDateFmt.format(new Date(rating.createdAt))}
                score={rating.score}
                comment={rating.comment}
                clamp
                starsLabel={t("starsLabel", { score: rating.score })}
              />
            ))}
          </ul>
        )}
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t("allHouseholdFeedback")}
      >
        <ul className="flex flex-col divide-y divide-neutral-100">
          {allRatings.map((rating) => (
            <ReviewRow
              key={rating.id}
              name={rating.reviewer?.fullName || t("householdUser")}
              date={fullDateFmt.format(new Date(rating.createdAt))}
              score={rating.score}
              comment={rating.comment}
              starsLabel={t("starsLabel", { score: rating.score })}
            />
          ))}
        </ul>
          {allRatings.length === 0 && (
            <div className="py-8 text-center text-body-sm text-neutral-500">
              {t("noFeedbackAvailable")}
            </div>
          )}
      </Modal>
    </>
  );
}

/** One household review: initial, name and date, stars on the right, then the comment. */
function ReviewRow({
  name,
  date,
  score,
  comment,
  clamp = false,
  starsLabel,
}: {
  name: string;
  date: string;
  score: number;
  comment?: string | null;
  clamp?: boolean;
  starsLabel: string;
}) {
  return (
    <li className="flex gap-3 py-3.5">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF7F0] text-body-sm font-bold text-[#147D64]"
        aria-hidden="true"
      >
        {name.trim().charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-body-sm">
            <span className="font-semibold text-neutral-900">{name}</span>
            <span className="text-neutral-400"> · {date}</span>
          </p>
          <span className="flex shrink-0 items-center gap-0.5" role="img" aria-label={starsLabel}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Star
                key={i}
                className={`h-3.5 w-3.5 ${i < score ? "fill-amber-400 text-amber-400" : "fill-neutral-200 text-neutral-200"}`}
                aria-hidden="true"
              />
            ))}
          </span>
        </div>
        {comment && (
          <p className={`mt-1 text-body-sm leading-relaxed text-neutral-700 ${clamp ? "line-clamp-2" : ""}`}>{comment}</p>
        )}
      </div>
    </li>
  );
}
