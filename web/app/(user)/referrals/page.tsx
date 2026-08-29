"use client";

import React, { useEffect, useState } from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getReferralDashboard, ReferralDashboardData } from "@/lib/api/referrals";
import { useTranslations } from "next-intl";

export default function ReferralsPage() {
  const t = useTranslations("referralsPage");
  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    getReferralDashboard()
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        setError(err.message || t("loadError"));
      })
      .finally(() => {
        setLoading(false);
      });
  }, [t]);

  const handleCopyCode = () => {
    if (data?.referralCode) {
      navigator.clipboard.writeText(data.referralCode).then(() => {
        showToast(t("codeCopied"));
      });
    }
  };

  const handleShareLink = () => {
    if (data?.referralCode) {
      const link = `${window.location.origin}/signup?ref=${data.referralCode}`;
      if (navigator.share) {
        navigator.share({
          title: t("shareLinkTitle"),
          text: t("shareLinkText"),
          url: link,
        }).catch((err) => {
          if (err.name !== 'AbortError') {
            navigator.clipboard.writeText(link).then(() => {
              showToast(t("linkCopied"));
            });
          }
        });
      } else {
        navigator.clipboard.writeText(link).then(() => {
          showToast(t("linkCopied"));
        });
      }
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className="flex h-64 items-center justify-center">
          <p className="text-neutral-500">{t("loading")}</p>
        </div>
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer>
        <div className="flex h-64 items-center justify-center">
          <p className="text-red-500">{error || t("errorGeneric")}</p>
        </div>
      </PageContainer>
    );
  }

  const milestones = [
    { count: 10, reward: t("rewards.greenPoints", { points: 100 }) },
    { count: 20, reward: t("rewards.greenPoints", { points: 300 }) },
    { count: 30, reward: t("rewards.toteBag") },
    { count: 50, reward: t("rewards.treeSapling") },
  ];

  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-6 pb-8">

        {/* My Referral Code */}
        <section>
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4 rounded-md bg-gradient-to-br from-primary-50 to-emerald-50 border border-primary-100 shadow-sm">
            <div>
              <h2 className="text-[14px] font-bold text-[#0F172A]">{t("yourReferralCode")}</h2>
              <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("yourReferralCodeSubtitle")}</p>
              <div className="mt-3 flex items-center gap-4 bg-white px-4 py-2 rounded-md border border-primary-200 shadow-sm w-fit">
                <span className="text-xl font-mono font-bold tracking-widest text-primary-600">
                  {data.referralCode}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              <Button onClick={handleCopyCode} variant="secondary" size="sm" className="w-full sm:w-auto min-w-[120px]">
                {t("copyCodeBtn")}
              </Button>
              <Button onClick={handleShareLink} size="sm" className="w-full sm:w-auto min-w-[120px]">
                {t("shareLinkBtn")}
              </Button>
            </div>
          </div>
        </section>

        {/* Statistics */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-neutral-800 p-4 text-center hover:bg-[#F8FAFC] transition-colors flex flex-col justify-center h-[85px]">
            <h3 className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1">{t("stats.friendsInvited")}</h3>
            <p className="text-xl font-bold text-[#0F172A] leading-none">{data.friendsInvited}</p>
          </div>
          <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-emerald-500 p-4 text-center hover:bg-[#F8FAFC] transition-colors flex flex-col justify-center h-[85px]">
            <h3 className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1">{t("stats.successfulReferrals")}</h3>
            <p className="text-xl font-bold text-[#0F172A] leading-none">{data.successfulReferrals}</p>
          </div>
          <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-primary-500 p-4 text-center hover:bg-[#F8FAFC] transition-colors flex flex-col justify-center h-[85px] relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-tr from-primary-400 to-emerald-500 opacity-5 pointer-events-none" />
            <h3 className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1 relative z-10">{t("stats.greenPointsEarned")}</h3>
            <p className="text-xl font-bold text-[#0F172A] leading-none relative z-10">{data.referralPointsEarned}</p>
          </div>
        </section>

        {/* Milestone Rewards */}
        <section>
          <h2 className="text-[14px] font-bold text-[#0F172A] mb-3">{t("milestoneRewards")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {milestones.map((m) => {
              const achieved = data.successfulReferrals >= m.count;
              const claimed = data.milestonesClaimed.includes(m.count);
              
              return (
                <div 
                  key={m.count} 
                  className={`p-4 flex flex-col items-center text-center transition-all rounded-md shadow-sm border ${
                    achieved ? "border-primary-500 bg-primary-50/50" : "border-[#E2E8F0] bg-white opacity-70 grayscale hover:grayscale-0"
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 text-[12px] font-bold ${
                    achieved ? "bg-primary-100 text-primary-700" : "bg-[#F1F5F9] text-[#64748B]"
                  }`}>
                    {m.count}
                  </div>
                  <h4 className="font-bold text-[12px] text-[#0F172A] mb-1">{m.reward}</h4>
                  <p className="text-[10px] text-[#64748B] mt-auto font-medium">
                    {claimed ? (
                      <span className="text-primary-600 font-bold flex items-center gap-1 justify-center uppercase tracking-wider">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                        {t("milestoneClaimed")}
                      </span>
                    ) : achieved ? (
                      <span className="text-primary-600 font-bold uppercase tracking-wider">{t("milestoneAchieved")}</span>
                    ) : (
                      t("milestoneMoreToGo", { count: m.count - data.successfulReferrals })
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Referral History */}
        <section>
          <h2 className="text-[14px] font-bold text-[#0F172A] mb-3">{t("history.title")}</h2>
          <div className="overflow-hidden bg-white rounded-md border border-[#E2E8F0] shadow-sm">
            {data.history.length === 0 ? (
              <div className="p-8 text-center text-[#64748B] text-[12px] font-medium">
                {t("history.empty")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("history.columns.friendName")}</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("history.columns.registrationDate")}</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("history.columns.firstPickupStatus")}</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("history.columns.rewardStatus")}</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("history.columns.greenPoints")}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-[#E2E8F0]">
                    {data.history.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-[12px] font-bold text-[#0F172A]">
                          {item.friendName}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px] font-medium text-[#64748B]">
                          {new Date(item.registrationDate).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px]">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${
                            item.firstPickupStatus === "Completed" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                            item.firstPickupStatus === "In Progress" ? "bg-blue-50 text-blue-700 border-blue-100" :
                            "bg-neutral-50 text-neutral-700 border-neutral-200"
                          }`}>
                            {item.firstPickupStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px]">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${
                            item.rewardStatus === "Rewarded" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                            item.rewardStatus === "Pending Approval" ? "bg-amber-50 text-amber-700 border-amber-100" :
                            "bg-neutral-50 text-neutral-700 border-neutral-200"
                          }`}>
                            {item.rewardStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px] font-bold text-[#64748B]">
                          <span className={item.greenPointsEarned !== "0" ? "text-success-600" : ""}>
                            {item.greenPointsEarned}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      {toastMessage && (
        <div className="fixed bottom-4 right-4 bg-neutral-900 text-white px-4 py-3 rounded shadow-lg z-50 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4">
          <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          {toastMessage}
        </div>
      )}
    </div>
    </PageContainer>
  );
}
