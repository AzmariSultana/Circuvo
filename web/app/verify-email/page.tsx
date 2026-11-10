import { Suspense } from "react";
import { VerifyEmailForm } from "./VerifyEmailForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Verify email", robots: { index: false } };


export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailForm />
    </Suspense>
  );
}
