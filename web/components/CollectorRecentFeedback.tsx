"use client";

import * as React from "react";
import { MessageSquare, ExternalLink, Star } from "lucide-react";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { Modal } from "@/components/Modal";
import { getMyRatings, type CollectorRating as BaseCollectorRating } from "@/lib/api/users";
import { format } from "date-fns";
import { useTranslations } from "next-intl";

interface CollectorRating extends BaseCollectorRating {
  reviewer?: {
    fullName?: string;
  };
}

export function CollectorRecentFeedback() {
  const t = useTranslations("collectorRatings");
  const [allRatings, setAllRatings] = React.useState<CollectorRating[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    getMyRatings()
      .then((res) => {
        if (!cancelled) {
          // Store all ratings that have comments for the modal
          const withComments = (res.ratings as CollectorRating[]).filter(r => r.comment && r.comment.trim() !== "");
          setAllRatings(withComments);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return (
      <Card className="glass-panel p-8 border-0 shadow-sm rounded-2xl w-full">
        <p className="text-body-sm text-neutral-500 animate-pulse">{t("loadingReviews")}</p>
      </Card>
    );
  }

  if (allRatings.length === 0) {
    return null;
  }

  // Display only the top 3 on the dashboard
  const topRatings = allRatings.slice(0, 3);

  return (
    <>
      <Card className="p-8 bg-white border-0 ring-1 ring-neutral-200/60 shadow-sm rounded-2xl w-full flex flex-col">
        <div className="flex justify-between items-center mb-6 border-b border-neutral-100 pb-5">
          <h3 className="text-h4 font-heading text-neutral-900 flex items-center gap-2">
            <Icon icon={MessageSquare} className="h-5 w-5 text-primary-500" />
            Recent Household Feedback
          </h3>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="text-sm font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1 transition-colors"
          >
            View All Reviews
            <Icon icon={ExternalLink} className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {topRatings.map((rating) => {
            const reviewerName = rating.reviewer?.fullName || "Household User";
            return (
              <div key={rating.id} className="bg-neutral-50/50 rounded-xl p-6 border border-neutral-100/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.02)] transition-all hover:bg-white hover:border-neutral-200/60 hover:shadow-md">
                <p className="text-body text-neutral-800 italic leading-relaxed">"{rating.comment}"</p>
                
                <div className="flex items-center gap-1 mt-5 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={`h-4 w-4 ${i < rating.score ? "fill-amber-400 text-amber-400" : "fill-neutral-200 text-neutral-200"}`} 
                    />
                  ))}
                </div>
                
                <p className="text-sm font-medium text-neutral-700">— {reviewerName}</p>
                <p className="text-sm text-neutral-400 mt-0.5">{format(new Date(rating.createdAt), "MMM d, yyyy")}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="All Household Feedback"
      >
        <div className="flex flex-col gap-4 py-2">
          {allRatings.map((rating) => {
            const reviewerName = rating.reviewer?.fullName || "Household User";
            return (
              <div key={rating.id} className="bg-neutral-50/50 rounded-xl p-6 border border-neutral-100/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.02)]">
                <p className="text-body text-neutral-800 italic leading-relaxed">"{rating.comment}"</p>
                
                <div className="flex items-center gap-1 mt-5 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={`h-4 w-4 ${i < rating.score ? "fill-amber-400 text-amber-400" : "fill-neutral-200 text-neutral-200"}`} 
                    />
                  ))}
                </div>
                
                <p className="text-sm font-medium text-neutral-700">— {reviewerName}</p>
                <p className="text-sm text-neutral-400 mt-0.5">{format(new Date(rating.createdAt), "MMM d, yyyy")}</p>
              </div>
            );
          })}
          {allRatings.length === 0 && (
            <div className="text-center py-8 text-neutral-500">
              No feedback available yet.
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
