"use client";

import { useTranslations } from "next-intl";
import { NavBar } from "@/components/NavBar";
import { BrandLogo } from "@/components/BrandLogo";
import { NavAuthActions, MobileNavAuthFooter } from "@/components/NavAuthActions";

export function SiteNavBar() {
  const t = useTranslations("home.nav");
  const navLinks = [
    { label: t("howItWorks"), href: "/#how-it-works" },
    { label: t("impact"), href: "/#impact" },
    { label: t("solution"), href: "/solutions" },
    { label: t("about"), href: "/about" },
  ];

  return (
    <NavBar
      brand={<BrandLogo />}
      links={navLinks}
      actions={<NavAuthActions />}
      mobileFooter={<MobileNavAuthFooter />}
    />
  );
}
