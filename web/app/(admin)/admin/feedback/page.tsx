"use client";

import { useEffect, useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/lib/auth/AuthContext";
import { authFetch } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";

type Feedback = {
  id: string;
  willUse: "YES" | "NO" | "MAYBE";
  helpInRealLife: number;
  positiveImpact: number;
  suggestions: string | null;
  dislikes: string | null;
  rating: number;
  createdAt: string;
};

export default function AdminFeedbackPage() {
  const t = useTranslations("adminFeedback");
  const { user } = useAuth();
  
  const [feedbackList, setFeedbackList] = useState<Feedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [showQR, setShowQR] = useState(false);
  const feedbackUrl = typeof window !== "undefined" ? `${window.location.origin}/feedback` : "";
  const qrRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    async function fetchFeedback() {
      if (!user) return;
      try {
        const res = await authFetch<{ feedback: Feedback[] }>("/feedback");
        setFeedbackList(res.feedback);
      } catch (e) {
        setError("Error loading feedback");
      } finally {
        setIsLoading(false);
      }
    }
    fetchFeedback();
  }, [user]);

  if (isLoading) {
    return <div className="p-8 text-center text-neutral-500">Loading...</div>;
  }

  // Calculate chart data (Distribution of 1-5 scores)
  const total = feedbackList.length;
  
  const distribution = [
    { score: "1 Star", Helpfulness: 0, Impact: 0, Rating: 0 },
    { score: "2 Stars", Helpfulness: 0, Impact: 0, Rating: 0 },
    { score: "3 Stars", Helpfulness: 0, Impact: 0, Rating: 0 },
    { score: "4 Stars", Helpfulness: 0, Impact: 0, Rating: 0 },
    { score: "5 Stars", Helpfulness: 0, Impact: 0, Rating: 0 },
  ];

  if (total > 0) {
    feedbackList.forEach(item => {
      if (item.helpInRealLife >= 1 && item.helpInRealLife <= 5) distribution[item.helpInRealLife - 1].Helpfulness++;
      if (item.positiveImpact >= 1 && item.positiveImpact <= 5) distribution[item.positiveImpact - 1].Impact++;
      if (item.rating >= 1 && item.rating <= 5) distribution[item.rating - 1].Rating++;
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{t("title")}</h1>
          <p className="text-neutral-500 text-sm mt-1">View feedback from users</p>
        </div>
        <Button onClick={() => setShowQR(!showQR)} variant={showQR ? "secondary" : "primary"}>
          {t("generateQR")}
        </Button>
      </div>

      {showQR && (
        <Card className="p-6 md:p-8 flex flex-col md:flex-row items-center gap-8 bg-neutral-50/50">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-neutral-100">
            <QRCodeSVG
              ref={qrRef}
              value={feedbackUrl}
              size={200}
              level="H"
              includeMargin={true}
            />
          </div>
          <div className="flex-1 space-y-4">
            <div>
              <h3 className="text-xl font-bold text-neutral-900">{t("qrTitle")}</h3>
              <p className="text-neutral-500 mt-1">{t("qrDescription")}</p>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-white border border-neutral-200 px-4 py-3 rounded-lg text-sm text-neutral-700 truncate select-all">
                {feedbackUrl}
              </code>
              <Button
                variant="secondary"
                onClick={() => navigator.clipboard.writeText(feedbackUrl)}
              >
                Copy
              </Button>
            </div>
          </div>
        </Card>
      )}

      {total > 0 && (
        <Card className="p-6 mb-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
            <h2 className="text-lg font-semibold text-neutral-900">Score Distribution</h2>
            <p className="text-sm text-neutral-500">Total Submissions: {total}</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="score" tick={{ fontSize: 12, fill: "#6b7280" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6b7280" }} axisLine={false} tickLine={false} />
                <Tooltip 
                  cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }} 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} />
                <Bar dataKey="Helpfulness" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Impact" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Rating" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {error ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl">{error}</div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-600">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-4">{t("table.date")}</th>
                  <th className="px-6 py-4">{t("table.willUse")}</th>
                  <th className="px-6 py-4 text-center">{t("table.help")}</th>
                  <th className="px-6 py-4 text-center">{t("table.impact")}</th>
                  <th className="px-6 py-4 text-center">{t("table.rating")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {feedbackList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-neutral-500">
                      No feedback received yet.
                    </td>
                  </tr>
                ) : (
                  feedbackList.map((item) => {
                    const dateObj = new Date(item.createdAt);
                    const formattedDate = dateObj.toLocaleDateString();
                    const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    return (
                      <tr key={item.id} className="hover:bg-neutral-50/50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-neutral-900 font-medium">
                          <div>{formattedDate}</div>
                          <div className="text-xs text-neutral-400 font-normal mt-0.5">{formattedTime}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "px-2.5 py-0.5 rounded-full text-xs font-medium",
                            item.willUse === "YES" ? "bg-green-100 text-green-800" : item.willUse === "NO" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"
                          )}>
                            {item.willUse}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center font-medium">
                          {item.helpInRealLife}/5
                        </td>
                        <td className="px-6 py-4 text-center font-medium">
                          {item.positiveImpact}/5
                        </td>
                        <td className="px-6 py-4 text-center font-medium text-yellow-600">
                          {item.rating}/5
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="mt-8">
        <h2 className="text-xl font-bold text-neutral-900 mb-6">Written Feedback</h2>
        {feedbackList.some(item => item.suggestions || item.dislikes) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feedbackList
              .filter(item => item.suggestions || item.dislikes)
              .map(item => {
                const dateObj = new Date(item.createdAt);
                const formattedDate = dateObj.toLocaleDateString();
                const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return (
                  <Card key={`written-${item.id}`} className="p-6">
                    <div className="flex items-center justify-between mb-4 pb-4 border-b border-neutral-100">
                      <span className="text-sm font-medium text-neutral-500">
                        {formattedDate} at {formattedTime}
                      </span>
                      <span className="flex items-center gap-1 text-sm font-semibold text-yellow-600">
                        ★ {item.rating}/5
                      </span>
                    </div>
                    
                    <div className="space-y-4">
                      {item.suggestions && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-green-600 mb-1">Suggestions & Improvements</h4>
                          <p className="text-neutral-700 text-sm whitespace-pre-wrap">{item.suggestions}</p>
                        </div>
                      )}
                      
                      {item.dislikes && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-red-600 mb-1">Dislikes / Issues</h4>
                          <p className="text-neutral-700 text-sm whitespace-pre-wrap">{item.dislikes}</p>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
          </div>
        ) : (
          <Card className="p-12 text-center text-neutral-500 bg-neutral-50/50">
            No written suggestions or dislikes have been submitted yet.
          </Card>
        )}
      </div>
    </div>
  );
}
