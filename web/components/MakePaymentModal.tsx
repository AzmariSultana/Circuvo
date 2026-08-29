import * as React from "react";
import { X, CreditCard, Banknote } from "lucide-react";
import { Button } from "./Button";
import { authFetch } from "@/lib/api/auth";

interface MakePaymentModalProps {
  pickupId?: string;
  amount: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function MakePaymentModal({ pickupId, amount, onClose, onSuccess }: MakePaymentModalProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = React.useState<"SSLCOMMERZ" | "COD" | null>(null);

  const handleProceed = async () => {
    if (!selectedMethod) return;
    setIsLoading(true);
    setError(null);


    if (selectedMethod === "SSLCOMMERZ") {
      try {
        const res = await authFetch<{ gatewayUrl?: string }>("/payments/initiate", {
          method: "POST",
          body: JSON.stringify({ pickupId }),
        });
        
        console.log("SSLCommerz Initiate Response:", res);
        
        if (!res?.gatewayUrl) {
          throw new Error("Failed to initialize SSLCommerz payment: Invalid gateway URL");
        }
        
        window.location.href = res.gatewayUrl;
      } catch (err: any) {
        setError(err.message || "Failed to initiate payment");
        setIsLoading(false);
      }
    } else if (selectedMethod === "COD") {
      try {
        await authFetch("/payments/cod", {
          method: "POST",
          body: JSON.stringify({ pickupId }),
        });
        onSuccess();
      } catch (err: any) {
        setError(err.message || "Failed to complete COD payment");
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-md border border-[#E2E8F0] shadow-xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-[#E2E8F0] bg-[#F1F5F9]">
          <h2 className="text-[15px] font-bold text-[#0F172A]">Make Payment</h2>
          <button
            onClick={onClose}
            className="h-9 w-9 flex items-center justify-center rounded-md bg-white border border-[#E2E8F0] text-neutral-500 hover:bg-[#F1F5F9] transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          <div className="text-center">
            <p className="text-[11px] font-medium text-neutral-500">Amount to Pay</p>
            <p className="text-3xl font-bold text-emerald-600 mt-1">৳{amount.toLocaleString()}</p>
          </div>

          {error && <p className="text-[12px] font-medium text-red-600 bg-red-50 p-3 rounded-md border border-red-100">{error}</p>}

          <div className="flex flex-col gap-2 mt-2">
            <button
              onClick={() => setSelectedMethod("SSLCOMMERZ")}
              disabled={isLoading}
              className={`w-full flex justify-start items-center gap-4 py-3 px-4 border-2 rounded-md transition-all ${
                selectedMethod === "SSLCOMMERZ"
                  ? "border-role-collector-500 bg-role-collector-50 text-role-collector-900 ring-2 ring-role-collector-500/20"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-role-collector-500/40 hover:bg-neutral-50"
              } ${isLoading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <CreditCard size={22} className={selectedMethod === "SSLCOMMERZ" ? "text-role-collector-500" : "text-neutral-400"} />
              <div className="flex flex-col items-start">
                <span className="font-bold text-[13px]">Pay Online</span>
                <span className="text-[11px] font-medium opacity-80 mt-0.5">Secure payment via SSLCommerz</span>
              </div>
            </button>

            <button
              onClick={() => setSelectedMethod("COD")}
              disabled={isLoading}
              className={`w-full flex justify-start items-center gap-4 py-3 px-4 border-2 rounded-md transition-all ${
                selectedMethod === "COD"
                  ? "border-role-collector-500 bg-role-collector-50 text-role-collector-900 ring-2 ring-role-collector-500/20"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-role-collector-500/40 hover:bg-neutral-50"
              } ${isLoading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <Banknote size={22} className={selectedMethod === "COD" ? "text-role-collector-500" : "text-neutral-400"} />
              <div className="flex flex-col items-start">
                <span className="font-bold text-[13px]">Cash on Delivery</span>
                <span className="text-[11px] font-medium opacity-80 mt-0.5">Pay in cash when collected</span>
              </div>
            </button>
          </div>
        </div>

        <div className="p-4 pt-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleProceed}
            disabled={isLoading || !selectedMethod}
            className="bg-role-collector-500 hover:bg-role-collector-700 px-6"
          >
            {isLoading ? "Processing..." : "Proceed to Payment"}
          </Button>
        </div>
      </div>
    </div>
  );
}
