import { Suspense } from "react";
import { VerifyEmailForm } from "./VerifyEmailForm";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Verify email" },
    bn: { title: "ইমেইল যাচাই" },
  },
  { robots: { index: false } },
);


export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailForm />
    </Suspense>
  );
}
