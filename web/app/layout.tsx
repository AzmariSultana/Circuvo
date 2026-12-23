import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Inter, IBM_Plex_Mono, Righteous, Noto_Sans_Bengali } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { publicEnv } from "@/lib/env";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-heading",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-data",
  display: "swap",
});

const righteous = Righteous({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-brand",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#114E29",
  width: "device-width",
  initialScale: 1,
};

const baseMetadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  applicationName: "Circuvo",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Circuvo",
  },
  other: {
    google: "notranslate",
  },
};

/** Default title, title template, description, and social share metadata follow the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
  const bn = (await getLocale()) === "bn";
  const defaultTitle = bn
    ? "সার্কুভো - বাংলাদেশে রিসাইক্লিং পিকআপ"
    : "Circuvo - Recycling pickups in Bangladesh";
  const description = bn
    ? "বাংলাদেশের ডিজিটাল রিসাইক্লিং লজিস্টিকস প্ল্যাটফর্ম"
    : "Digital recycling logistics platform for Bangladesh";
  const ogImage = {
    url: "/images/og-preview.png",
    width: 1200,
    height: 630,
    type: "image/png",
    alt: bn
      ? "সার্কুভো - আজকের দরে বাসা থেকেই ভাঙারি বিক্রি করুন"
      : "Circuvo - Sell scrap from your place, at today's price",
  };

  return {
    ...baseMetadata,
    title: bn
      ? { default: defaultTitle, template: "%s · সার্কুভো" }
      : { default: defaultTitle, template: "%s · Circuvo" },
    description,
    openGraph: {
      type: "website",
      siteName: "Circuvo",
      locale: bn ? "bn_BD" : "en_US",
      alternateLocale: bn ? ["en_US"] : ["bn_BD"],
      url: "/",
      title: defaultTitle,
      description,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      translate="no"
      className={`notranslate ${plusJakartaSans.variable} ${inter.variable} ${ibmPlexMono.variable} ${righteous.variable} ${notoSansBengali.variable}`}
      suppressHydrationWarning
    >
      <body translate="no" className="notranslate" suppressHydrationWarning>
        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <PwaRegistrar />
            {children}
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
