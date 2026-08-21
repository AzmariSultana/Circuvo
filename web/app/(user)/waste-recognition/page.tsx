"use client";

import * as React from "react";
import { Camera, CheckCircle, XCircle, Info, UploadCloud, FileImage, Trash2, ArrowRight } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { Divider } from "@/components/Divider";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";
import {
  scanWastePhotos,
  estimateWasteValue,
  getMyWasteScans,
  correctWasteScan,
  type WasteScan,
} from "@/lib/api/wasteRecognition";

const scanErrorMessages: Record<string, string> = {
  UNSUPPORTED_FILE_TYPE: "Please upload JPEG, PNG, or WEBP images.",
  FILE_TOO_LARGE: "Each image must be smaller than 5MB.",
  FILE_REQUIRED: "Please choose at least one photo.",
  TOO_MANY_FILES: "You can upload a maximum of 4 photos.",
  NO_LABELS_DETECTED: "Couldn't identify anything. Try a clearer shot.",
  VISION_NOT_CONFIGURED: "Waste recognition isn't available right now.",
  VISION_FAILED: "Couldn't analyze that photo right now. Please try again.",
  ESTIMATION_FAILED: "Couldn't estimate value right now. Please try again.",
};

function resolveScanErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof AuthApiError) {
    return scanErrorMessages[err.code] ?? fallback;
  }
  return fallback;
}

const CATEGORY_LABELS: Record<WasteScan["detectedCategory"], string> = {
  PLASTIC: "Plastic",
  PAPER: "Paper",
  METAL: "Metal",
  GLASS: "Glass",
  ELECTRONIC: "Electronic",
  ORGANIC: "Organic",
  MIXED: "Mixed",
  OTHER: "Other",
};

export default function WasteRecognitionView() {
  const { user, isLoading } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });

  const [files, setFiles] = React.useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = React.useState<string[]>([]);
  
  type Step = "upload" | "scanning" | "questions" | "estimating" | "result";
  const [step, setStep] = React.useState<Step>("upload");
  const [scanError, setScanError] = React.useState<string | null>(null);
  
  const [result, setResult] = React.useState<WasteScan | null>(null);
  const [userAnswers, setUserAnswers] = React.useState<Record<string, string>>({});

  const [history, setHistory] = React.useState<WasteScan[] | null>(null);
  const [historyError, setHistoryError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadHistory = React.useCallback(() => {
    setHistoryError(null);
    getMyWasteScans()
      .then(({ scans }) => setHistory(scans))
      .catch((err: unknown) => {
        setHistoryError(
          resolveScanErrorMessage(err, "Couldn't load your scan history. Try refreshing."),
        );
      });
  }, []);

  React.useEffect(() => {
    if (!user) return;
    loadHistory();
  }, [user, loadHistory]);

  // Cleanup object URLs
  React.useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  function handleFilesSelected(newFiles: FileList | null) {
    if (!newFiles) return;
    const array = Array.from(newFiles);
    if (files.length + array.length > 4) {
      setScanError("You can only select up to 4 images.");
      return;
    }
    setScanError(null);
    setFiles((prev) => [...prev, ...array]);
    
    const newUrls = array.map((file) => URL.createObjectURL(file));
    setPreviewUrls((prev) => [...prev, ...newUrls]);
  }

  function handleRemoveFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleStartScan() {
    if (files.length === 0) return;
    setStep("scanning");
    setScanError(null);
    try {
      const { scan } = await scanWastePhotos(files);
      setResult(scan);
      
      // If AI generated questions, go to questions step, else go straight to result
      if (scan.additionalQuestions && scan.additionalQuestions.length > 0) {
        setStep("questions");
        const initialAnswers: Record<string, string> = {};
        scan.additionalQuestions.forEach((q) => {
          initialAnswers[q] = "";
        });
        setUserAnswers(initialAnswers);
      } else {
        setStep("result");
      }
      loadHistory();
    } catch (err) {
      setStep("upload");
      setScanError(resolveScanErrorMessage(err, "Couldn't analyze photos. Try again."));
    }
  }

  async function handleAnswerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!result) return;
    
    // Validate all answered
    const unanswered = result.additionalQuestions?.find(q => !userAnswers[q]?.trim());
    if (unanswered) {
      setScanError("Please answer all questions before proceeding.");
      return;
    }

    setStep("estimating");
    setScanError(null);
    try {
      const { scan } = await estimateWasteValue(result.id, userAnswers);
      setResult(scan);
      setStep("result");
      loadHistory();
    } catch (err) {
      setStep("questions");
      setScanError(resolveScanErrorMessage(err, "Couldn't estimate value. Try again."));
    }
  }

  function handleTryAnother() {
    setResult(null);
    setScanError(null);
    setStep("upload");
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setFiles([]);
    setPreviewUrls([]);
    setUserAnswers({});
  }

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">Loading…</p>
      </PageContainer>
    );
  }

  if (!user) return null;

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader 
        title="Vision AI" 
        subtitle="Upload photos of your waste items for deep analysis and value estimation." 
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Image Upload & Flow */}
        <div className="lg:col-span-7">
          <Card className="p-6 md:p-8 bg-white rounded-3xl shadow-sm border border-neutral-100 transition-all min-h-[500px] flex flex-col relative overflow-hidden">
            
            {(step === "upload" || step === "scanning") && (
              <div className="flex-1 flex flex-col justify-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = ""; // Reset
                  }}
                />

                {files.length === 0 ? (
                  <div 
                    className="w-full flex flex-col items-center justify-center gap-6 py-20 px-4 text-center border-2 border-dashed border-primary-200 rounded-[2rem] bg-primary-50/40 hover:bg-primary-50 transition-all cursor-pointer group"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-white text-primary-600 shadow-sm group-hover:scale-110 transition-transform duration-300">
                      <Icon icon={UploadCloud} size="xl" aria-hidden />
                    </div>
                    <div>
                      <p className="font-heading text-h3 text-neutral-900">Upload Photos</p>
                      <p className="mt-2 text-body text-neutral-500 max-w-xs mx-auto">
                        Add up to 4 clear photos of the item from different angles.
                      </p>
                    </div>
                    <Button className="px-8 mt-2 rounded-full shadow-sm">
                      Choose photos
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-2 gap-4">
                      {previewUrls.map((url, i) => (
                        <div key={url} className="relative group overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 aspect-[4/3]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Preview ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {step === "upload" && (
                            <button
                              onClick={() => handleRemoveFile(i)}
                              className="absolute top-3 right-3 bg-white/90 p-2 rounded-full text-red-500 shadow hover:bg-red-50 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      {files.length < 4 && step === "upload" && (
                        <div 
                          onClick={() => fileInputRef.current?.click()}
                          className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 text-neutral-500 aspect-[4/3] cursor-pointer hover:bg-neutral-100 hover:border-primary-300 hover:text-primary-600 transition-colors"
                        >
                          <Camera className="w-8 h-8 mb-2" />
                          <span className="text-sm font-medium">Add more</span>
                        </div>
                      )}
                    </div>
                    
                    {step === "scanning" && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-md rounded-3xl">
                        <div className="relative flex flex-col items-center gap-6">
                          <div className="relative w-24 h-24">
                            <div className="absolute inset-0 rounded-full border-4 border-primary-100"></div>
                            <div className="absolute inset-0 rounded-full border-4 border-primary-500 border-t-transparent animate-spin"></div>
                            <div className="absolute inset-0 flex items-center justify-center text-primary-600">
                              <Camera className="w-8 h-8 animate-pulse" />
                            </div>
                          </div>
                          <div className="text-center">
                            <p className="text-xl font-heading text-neutral-900 mb-2">AI is analyzing...</p>
                            <p className="text-sm text-neutral-500">Detecting object, condition, and damage.</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                
                {scanError && (
                  <div className="mt-4"><ErrorBanner>{scanError}</ErrorBanner></div>
                )}
                
                {step === "upload" && files.length > 0 && (
                  <div className="mt-8 flex justify-end">
                    <Button onClick={handleStartScan} className="px-8 rounded-full text-lg h-12 shadow-md">
                      Analyze Item <ArrowRight className="ml-2 w-5 h-5" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(step === "questions" || step === "estimating") && result && (
              <div className="flex-1 flex flex-col">
                <div className="mb-6 pb-6 border-b border-neutral-100 flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-neutral-100 flex-shrink-0 shadow-sm border border-neutral-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={result.imageUrls?.[0] || result.imageUrl} alt="Item" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-primary-600 uppercase tracking-wider mb-1">Detected</p>
                    <h3 className="text-xl font-bold text-neutral-900">{result.objectType || CATEGORY_LABELS[result.detectedCategory]}</h3>
                  </div>
                </div>

                <h3 className="text-lg font-heading mb-4">We need a bit more info to estimate value</h3>
                
                <form onSubmit={handleAnswerSubmit} className="flex-1 flex flex-col relative">
                  <div className="flex-1 space-y-6">
                    {result.additionalQuestions?.map((q, idx) => (
                      <div key={idx} className="space-y-2">
                        <label className="block text-sm font-semibold text-neutral-900">{q}</label>
                        <input
                          type="text"
                          required
                          value={userAnswers[q] || ""}
                          onChange={(e) => setUserAnswers(prev => ({ ...prev, [q]: e.target.value }))}
                          className="w-full border border-neutral-300 rounded-xl px-4 py-3 bg-neutral-50 focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                          placeholder="Type your answer here..."
                          disabled={step === "estimating"}
                        />
                      </div>
                    ))}
                  </div>
                  
                  {scanError && (
                    <div className="mt-4"><ErrorBanner>{scanError}</ErrorBanner></div>
                  )}

                  <div className="mt-8 flex justify-end">
                    <Button type="submit" disabled={step === "estimating"} className="px-8 rounded-full shadow-md">
                      {step === "estimating" ? "Estimating..." : "Get Final Report"}
                    </Button>
                  </div>

                  {step === "estimating" && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-md rounded-2xl">
                      <div className="h-12 w-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mb-4" />
                      <p className="font-medium text-neutral-800">Calculating value...</p>
                    </div>
                  )}
                </form>
              </div>
            )}

            {step === "result" && result && (
              <div className="flex-1 flex flex-col justify-center items-center text-center py-10 animate-in fade-in zoom-in duration-500">
                <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6 shadow-sm">
                  <CheckCircle className="w-12 h-12" />
                </div>
                <h2 className="text-3xl font-bold font-heading text-neutral-900 mb-2">Analysis Complete</h2>
                <p className="text-neutral-500 mb-8 max-w-md">
                  We've successfully processed your item. Check the detailed report on the right.
                </p>
                <Button variant="secondary" onClick={handleTryAnother} className="px-8 rounded-full bg-neutral-100 hover:bg-neutral-200">
                  Scan Another Item
                </Button>
              </div>
            )}

          </Card>
        </div>

        {/* Right Column: Results & History */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {result && (step === "questions" || step === "estimating" || step === "result") && (
            <Card className="bg-gradient-to-br from-white to-neutral-50 rounded-3xl shadow-md border-0 overflow-hidden relative">
              {/* Top Banner indicating status */}
              <div className="bg-primary-600 px-6 py-4 flex justify-between items-center text-white">
                <span className="font-semibold uppercase tracking-wider text-xs opacity-90">Analysis Report</span>
                <span className="bg-white/20 px-3 py-1 rounded-full text-xs font-medium backdrop-blur-sm">
                  {Math.round(result.confidence * 100)}% Match
                </span>
              </div>
              
              <div className="p-6">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-2xl font-bold text-neutral-900 mb-1">{result.objectType || CATEGORY_LABELS[result.detectedCategory]}</h3>
                    <p className="text-sm font-medium text-primary-600">{CATEGORY_LABELS[result.detectedCategory]}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-white p-4 rounded-2xl border border-neutral-100 shadow-sm">
                    <p className="text-xs text-neutral-500 mb-1">Visual Condition</p>
                    <p className="font-semibold text-neutral-900 text-sm">{result.visualCondition || "Unknown"}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-neutral-100 shadow-sm">
                    <p className="text-xs text-neutral-500 mb-1">Visible Damage</p>
                    <p className="font-semibold text-neutral-900 text-sm line-clamp-2" title={result.visibleDamage || ""}>{result.visibleDamage || "None visible"}</p>
                  </div>
                </div>

                {step === "result" && result.estimatedValueBasis && (
                  <div className="mb-6">
                    <div className="bg-green-50 border border-green-100 rounded-2xl p-5 shadow-inner relative overflow-hidden">
                      <div className="absolute -right-4 -top-4 w-24 h-24 bg-green-500/10 rounded-full blur-xl"></div>
                      <p className="text-xs font-semibold text-green-700 uppercase tracking-wider mb-2">Estimated Value</p>
                      
                      {result.estimatedValueMin !== null && result.estimatedValueMax !== null ? (
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-bold text-green-800">৳{result.estimatedValueMin}</span>
                          <span className="text-lg font-medium text-green-700 mx-1">–</span>
                          <span className="text-3xl font-bold text-green-800">৳{result.estimatedValueMax}</span>
                        </div>
                      ) : (
                        <p className="text-lg font-bold text-neutral-700">Unable to estimate</p>
                      )}
                      
                      <p className="text-xs text-green-700/80 mt-3 flex items-start gap-1.5 leading-relaxed">
                        <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                        <span>{result.estimatedValueBasis}</span>
                      </p>
                    </div>
                  </div>
                )}

                {(step === "result" || step === "estimating" || step === "questions") && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className={result.isRecyclable ? "bg-green-100 text-green-600 p-2 rounded-full" : "bg-red-100 text-red-600 p-2 rounded-full"}>
                        {result.isRecyclable ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-semibold text-neutral-900 text-sm">{result.recyclabilityLevel || (result.isRecyclable ? "Recyclable" : "Not Recyclable")}</p>
                        {result.recyclabilityReason && (
                          <p className="text-xs text-neutral-500 line-clamp-1">{result.recyclabilityReason}</p>
                        )}
                      </div>
                    </div>

                    {result.preparationTip && (
                      <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-sm text-neutral-700">
                        <span className="font-semibold text-neutral-900 block mb-1">Preparation Tip:</span>
                        {result.preparationTip}
                      </div>
                    )}
                  </div>
                )}

              </div>
            </Card>
          )}

          {step === "upload" && (
            <Card className="p-6 bg-white rounded-3xl shadow-sm border border-neutral-100 flex-1">
              <h2 className="text-lg font-bold text-neutral-900 mb-4">Recent Scans</h2>
              
              {historyError && <ErrorBanner className="mb-4">{historyError}</ErrorBanner>}

              {!history && !historyError && (
                <div className="flex justify-center py-8">
                  <div className="h-6 w-6 border-2 border-neutral-200 border-t-primary-500 rounded-full animate-spin" />
                </div>
              )}

              {history && history.length === 0 && (
                <div className="text-center py-10 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
                  <p className="text-sm text-neutral-500">No scans yet.</p>
                </div>
              )}

              {history && history.length > 0 && (
                <ul className="flex flex-col gap-3">
                  {history.slice(0, 5).map((scan) => (
                    <li key={scan.id} className="flex items-center gap-3 p-3 rounded-2xl hover:bg-neutral-50 border border-transparent hover:border-neutral-100 transition-colors">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200 flex-shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={scan.imageUrls?.[0] || scan.imageUrl} alt="Thumbnail" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-neutral-900 truncate">
                          {scan.objectType || CATEGORY_LABELS[scan.detectedCategory]}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {scan.estimatedValueMax ? `Up to ৳${scan.estimatedValueMax}` : "Unpriced"}
                        </p>
                      </div>
                      <div className={scan.isRecyclable ? "text-green-600" : "text-neutral-400"}>
                        {scan.isRecyclable ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
