"use client";

import { orderNumber } from "@/lib/orderNumber";
import * as React from "react";
import { format } from "date-fns";
import {
  Receipt,
  CheckCircle2,
  XCircle,
  Search,
  CreditCard,
  Banknote,
  Clock,
  Wallet,
  FileText,
  User,
  Truck,
  ListFilter
} from "lucide-react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { ReceiptModal } from "./ReceiptModal";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import { useTranslations } from "next-intl";
import { type PaymentRecord, confirmCashPayment, rejectCashPayment, isAwaitingCashConfirmation } from "@/lib/api/payments";
import { cn } from "@/lib/utils";

interface PaymentHistoryTableProps {
  payments: PaymentRecord[];
  type: "received" | "made";
  variant?: "default" | "user" | "collector";
  /** Called after the household confirms/rejects a cash payment, to refetch. */
  onChanged?: () => void;
}

export function PaymentHistoryTable({ payments, type, variant = "default", onChanged }: PaymentHistoryTableProps) {
  const isUser = variant === "user";
  const isCollector = variant === "collector";
  const useCompactFilterBar = isUser || isCollector;
  const filterFocusClass = isCollector ? "focus:border-role-collector-500" : "focus:border-primary-500";
  const t = useTranslations("paymentHistoryTable");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [methodFilter, setMethodFilter] = React.useState<string>("ALL");
  const [receiptPickupId, setReceiptPickupId] = React.useState<string | null>(null);
  const [cashActionId, setCashActionId] = React.useState<string | null>(null);
  const [cashError, setCashError] = React.useState<string | null>(null);

  const answerCashClaim = async (pickupId: string, received: boolean) => {
    setCashActionId(pickupId);
    setCashError(null);
    try {
      await (received ? confirmCashPayment(pickupId) : rejectCashPayment(pickupId));
      onChanged?.();
    } catch {
      setCashError(t("card.actionFailed"));
    } finally {
      setCashActionId(null);
    }
  };

  const handleDownloadReceipt = (payment: PaymentRecord) => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text(t("receiptPdf.title"), 14, 22);

    doc.setFontSize(12);
    doc.text(t("receiptPdf.transactionId", { value: payment.transactionId || payment.id }), 14, 32);
    doc.text(t("receiptPdf.date", { value: format(new Date(payment.createdAt), "PPpp") }), 14, 38);

    doc.text(t("receiptPdf.paymentMethod", { value: payment.paymentMethod }), 14, 48);
    doc.text(t("receiptPdf.status", { value: payment.status }), 14, 54);

    doc.text(t("receiptPdf.from", { name: payment.payer.fullName, email: payment.payer.email ?? "—" }), 14, 64);
    doc.text(t("receiptPdf.to", { name: payment.customer.fullName, email: payment.customer.email ?? "—" }), 14, 70);

    const relatedId = payment.pickupId || "N/A";

    doc.text(t("receiptPdf.relatedRequest", { type: t("types.smart"), id: relatedId.slice(-6).toUpperCase() }), 14, 80);

    doc.setFontSize(14);
    doc.text(t("receiptPdf.totalAmount", { amount: payment.amount.toLocaleString() }), 14, 95);

    doc.save(`receipt-${payment.id.slice(-6)}.pdf`);
  };

  // Derived Summary Stats
  const stats = React.useMemo(() => {
    let totalPayments = payments.length;
    let totalAmount = 0;
    let sslCommerzCount = 0;
    let codCount = 0;
    let pendingCount = 0;
    let completedCount = 0;

    payments.forEach(p => {
      if (p.status === "COMPLETED") {
        totalAmount += p.amount;
        completedCount++;
      }
      if (p.status === "PENDING") pendingCount++;
      if (p.paymentMethod === "SSLCOMMERZ") sslCommerzCount++;
      if (p.paymentMethod === "COD") codCount++;
    });

    return { totalPayments, totalAmount, sslCommerzCount, codCount, pendingCount, completedCount };
  }, [payments]);

  // Filtered Payments
  const filteredPayments = React.useMemo(() => {
    return payments.filter(p => {
      const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
      const matchesMethod = methodFilter === "ALL" || p.paymentMethod === methodFilter;

      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        p.id.toLowerCase().includes(searchLower) ||
        (p.transactionId && p.transactionId.toLowerCase().includes(searchLower)) ||
        (p.pickupId && p.pickupId.toLowerCase().includes(searchLower)) ||
        p.customer.fullName.toLowerCase().includes(searchLower) ||
        p.payer.fullName.toLowerCase().includes(searchLower);

      return matchesStatus && matchesMethod && matchesSearch;
    });
  }, [payments, statusFilter, methodFilter, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      {/* Households have a handful of payments: no stat tiles or filters, just the list. */}
      {!isUser && (
        <>
      {/* Summary Statistic Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-neutral-800 p-4 flex flex-col justify-center h-[85px]">
          <div className="flex items-center gap-2 text-[#64748B] mb-1">
            <Receipt className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{t("stats.total")}</span>
          </div>
          <span className="text-xl font-bold text-[#0F172A] leading-none">{stats.totalPayments}</span>
        </div>

        <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-emerald-500 p-4 flex flex-col justify-center h-[85px]">
          <div className="flex items-center gap-2 text-[#64748B] mb-1">
            <Wallet className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest">
              {type === "received" ? t("stats.received") : t("stats.paid")}
            </span>
          </div>
          <span className="text-xl font-bold text-[#0F172A] leading-none">৳{stats.totalAmount.toLocaleString()}</span>
        </div>

        <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-blue-500 p-4 flex flex-col justify-center h-[85px]">
          <div className="flex items-center gap-2 text-[#64748B] mb-1">
            <CreditCard className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{t("stats.online")}</span>
          </div>
          <span className="text-xl font-bold text-[#0F172A] leading-none">{stats.sslCommerzCount}</span>
        </div>

        <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-amber-500 p-4 flex flex-col justify-center h-[85px]">
          <div className="flex items-center gap-2 text-[#64748B] mb-1">
            <Banknote className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{t("stats.cod")}</span>
          </div>
          <span className="text-xl font-bold text-[#0F172A] leading-none">{stats.codCount}</span>
        </div>

        <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-orange-500 p-4 flex flex-col justify-center h-[85px]">
          <div className="flex items-center gap-2 text-[#64748B] mb-1">
            <Clock className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{t("stats.pending")}</span>
          </div>
          <span className="text-xl font-bold text-[#0F172A] leading-none">{stats.pendingCount}</span>
        </div>

        <div className="bg-white rounded-md shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-emerald-500 p-4 flex flex-col justify-center h-[85px]">
          <div className="flex items-center gap-2 text-[#64748B] mb-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{t("stats.completed")}</span>
          </div>
          <span className="text-xl font-bold text-[#0F172A] leading-none">{stats.completedCount}</span>
        </div>
      </div>

      {/* Filters & Search */}
      {useCompactFilterBar ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-3 rounded-md shadow-sm border border-[#E2E8F0] w-full">
          <select
            className={cn("bg-[#F8FAFC] border border-[#E2E8F0] text-[12px] text-[#1E293B] font-bold uppercase tracking-wide rounded px-3 py-2 outline-none w-full sm:w-[180px] shrink-0", filterFocusClass)}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">{t("filters.statusAll")}</option>
            <option value="COMPLETED">{t("filters.statusCompleted")}</option>
            <option value="PENDING">{t("filters.statusPending")}</option>
            <option value="FAILED">{t("filters.statusFailed")}</option>
            <option value="CANCELLED">{t("filters.statusCancelled")}</option>
          </select>

          <select
            className={cn("bg-[#F8FAFC] border border-[#E2E8F0] text-[12px] text-[#1E293B] font-bold uppercase tracking-wide rounded px-3 py-2 outline-none w-full sm:w-[160px] shrink-0", filterFocusClass)}
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="ALL">{t("filters.methodAll")}</option>
            <option value="SSLCOMMERZ">{t("filters.methodOnline")}</option>
            <option value="COD">{t("filters.methodCod")}</option>
          </select>

          <div className="relative w-full sm:w-[300px] sm:ml-auto shrink-0">
            <Icon icon={Search} size="sm" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              placeholder={t("filters.searchPlaceholder")}
              className={cn("bg-[#F8FAFC] border border-[#E2E8F0] text-[12px] text-[#1E293B] font-medium rounded pl-10 pr-3 py-2 outline-none w-full placeholder:text-[#94A3B8]", filterFocusClass)}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-md p-3 flex flex-col md:flex-row gap-3 items-center justify-between shadow-sm">
          <div className="relative w-full md:max-w-md h-9">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <Search className="w-3 h-3 text-[#94A3B8]" />
            </div>
            <input
              type="text"
              placeholder={t("filters.searchPlaceholder")}
              className="w-full h-full pr-3 bg-white border border-[#E2E8F0] rounded text-[12px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-all"
              style={{ paddingLeft: "2.25rem" }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
            <div className="flex items-center gap-2 shrink-0 h-9">
              <ListFilter className="w-3.5 h-3.5 text-[#94A3B8]" />
              <select
                className="h-full bg-white border border-[#E2E8F0] rounded px-3 text-[12px] font-medium text-[#0F172A] focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-all"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">{t("filters.statusAll")}</option>
                <option value="COMPLETED">{t("filters.statusCompleted")}</option>
                <option value="PENDING">{t("filters.statusPending")}</option>
                <option value="FAILED">{t("filters.statusFailed")}</option>
                <option value="CANCELLED">{t("filters.statusCancelled")}</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0 h-9">
              <select
                className="h-full bg-white border border-[#E2E8F0] rounded px-3 text-[12px] font-medium text-[#0F172A] focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-all"
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
              >
                <option value="ALL">{t("filters.methodAll")}</option>
                <option value="SSLCOMMERZ">{t("filters.methodOnline")}</option>
                <option value="COD">{t("filters.methodCod")}</option>
              </select>
            </div>
          </div>
        </div>
      )}

        </>
      )}

      {/* Cards List */}
      {filteredPayments.length === 0 ? (
        <div className="rounded-md border border-[#E2E8F0] bg-white p-12 flex flex-col items-center justify-center text-center shadow-sm">
          <div className="w-16 h-16 bg-[#F8FAFC] rounded-full flex items-center justify-center mb-4 border border-[#E2E8F0]">
            <Receipt className="w-8 h-8 text-[#94A3B8]" />
          </div>
          <h3 className="text-[14px] font-bold text-[#0F172A]">{t("empty.title")}</h3>
          <p className="mt-1 text-[11px] font-medium text-[#64748B] max-w-sm mx-auto">
            {t("empty.description")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {cashError && (
            <p role="alert" className="col-span-full text-[12px] font-medium text-red-600 bg-red-50 p-3 rounded-md border border-red-100">{cashError}</p>
          )}
          {filteredPayments.map((payment) => {
            const isCompleted = payment.status === "COMPLETED";
            const isPending = payment.status === "PENDING";
            const isOnline = payment.paymentMethod === "SSLCOMMERZ";
            const awaitingCash = isAwaitingCashConfirmation(payment);

            return (
              <div key={payment.id} className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-4 shadow-sm hover:shadow-md transition-all">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-0.5">
                      {t("types.smart")}
                    </p>
                    <p className="text-2xl font-black text-[#0F172A] tracking-tight">
                      ৳{payment.amount.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 items-end">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${isCompleted ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                        isPending ? "bg-orange-50 text-orange-700 border-orange-100" :
                          "bg-red-50 text-red-700 border-red-100"
                      }`}>
                      {awaitingCash ? t("card.awaitingConfirmation") : payment.status}
                    </span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${isOnline ? "bg-blue-50 text-blue-700 border-blue-100" :
                        payment.paymentMethod === "NOT_SELECTED" ? "bg-neutral-50 text-neutral-500 border-neutral-200" :
                          "bg-neutral-50 text-neutral-600 border-neutral-200"
                      }`}>
                      {isOnline ? <CreditCard size={10} /> : payment.paymentMethod === "NOT_SELECTED" ? <Clock size={10} /> : <Banknote size={10} />}
                      {payment.paymentMethod === "SSLCOMMERZ" ? t("card.methodOnline") : payment.paymentMethod === "NOT_SELECTED" ? t("card.methodNotSelected") : t("card.methodCash")}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 py-3 border-y border-[#E2E8F0] my-0.5">
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded bg-primary-50 flex items-center justify-center shrink-0 border border-primary-100">
                      <User className="w-3.5 h-3.5 text-primary-600" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-0.5">{t("card.customer")}</p>
                      <p className="text-[12px] font-bold text-[#0F172A] truncate">{payment.customer.fullName}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded bg-blue-50 flex items-center justify-center shrink-0 border border-blue-100">
                      <Truck className="w-3.5 h-3.5 text-blue-600" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-0.5">
                        {t("card.collector")}
                      </p>
                      <p className="text-[12px] font-bold text-[#0F172A] truncate">{payment.payer.fullName}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 text-[11px] font-medium text-[#64748B]">
                  <div className="flex justify-between items-center">
                    <span>{t("card.dateTime")}</span>
                    <span className="font-bold text-[#0F172A]">{format(new Date(payment.createdAt), "MMM d, yyyy h:mm a")}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>{t("card.requestId")}</span>
                    <span className="font-bold text-[#0F172A]">
                      {orderNumber(payment.pickupId)}
                    </span>
                  </div>
                  {isOnline && payment.transactionId && (
                    <div className="flex justify-between items-center">
                      <span>{t("card.transactionId")}</span>
                      <span className="font-mono text-[10px] font-bold text-[#0F172A] truncate max-w-[120px]">
                        {payment.transactionId}
                      </span>
                    </div>
                  )}
                </div>

                {isUser && awaitingCash && payment.pickupId && (
                  <div className="flex flex-col gap-2 rounded-md border border-orange-100 bg-orange-50 p-3" role="group" aria-label={t("card.awaitingConfirmation")}>
                    <p className="text-[11px] font-medium text-orange-800">{t("card.confirmPrompt")}</p>
                    <div className="flex gap-2">
                      <Button size="sm" className="flex-1 text-[11px]" disabled={cashActionId === payment.pickupId} onClick={() => answerCashClaim(payment.pickupId!, true)}>
                        {t("card.confirmReceived")}
                      </Button>
                      <Button variant="secondary" size="sm" className="flex-1 text-[11px]" disabled={cashActionId === payment.pickupId} onClick={() => answerCashClaim(payment.pickupId!, false)}>
                        {t("card.notReceived")}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex gap-2 mt-auto pt-1">
                  {isUser ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1 flex justify-center items-center gap-2 text-[11px]"
                      onClick={() => setReceiptPickupId(payment.pickupId)}
                      disabled={isPending || !payment.pickupId}
                    >
                      <FileText size={14} />
                      {isPending ? t("card.notAvailable") : t("card.receiptButton")}
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1 flex justify-center items-center gap-2 text-[11px]"
                        onClick={() => handleDownloadReceipt(payment)}
                        disabled={isPending}
                      >
                        <FileText size={14} />
                        {isPending ? t("card.notAvailable") : t("card.receiptButton")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="flex-1 flex justify-center items-center bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] hover:border-[#CBD5E1] text-[11px]"
                        onClick={() => handleDownloadReceipt(payment)}
                        disabled={isPending}
                      >
                        {t("card.viewDetails")}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isUser && receiptPickupId && (
        <ReceiptModal pickupId={receiptPickupId} onClose={() => setReceiptPickupId(null)} />
      )}
    </div>
  );
}
