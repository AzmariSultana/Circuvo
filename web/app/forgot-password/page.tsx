import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Reset password" },
    bn: { title: "পাসওয়ার্ড রিসেট" },
  },
  { robots: { index: false } },
);


export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
