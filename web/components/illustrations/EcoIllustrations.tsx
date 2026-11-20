import * as React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Layered green hills & 4 stylized eco-trees matching the bottom-right artwork
 * of the "Your Recycling Impact" card in sample-ui/Circuvo Recycling Dashboard-1.png.
 */
export function ImpactHillsArtwork({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-auto pointer-events-none select-none", className)}
      aria-hidden="true"
    >
      {/* Distant soft mint hill (left) */}
      <path d="M0 110 C55 82, 130 78, 205 110 Z" fill="#E2F2EA" />
      {/* Mid-ground pale green hill (center) */}
      <path d="M120 110 C190 74, 260 76, 340 110 Z" fill="#D0EADF" />
      {/* Foreground lush green hill (right) */}
      <path
        d="M235 110 C295 66, 365 58, 420 74 L420 110 Z"
        fill="url(#hillGrad)"
      />

      {/* Tree 1 (Left-most small rounded bush tree) */}
      <g transform="translate(278, 52)">
        <circle cx="14" cy="20" r="10" fill="#74C365" />
        <circle cx="24" cy="22" r="9" fill="#63B455" />
        <circle cx="19" cy="12" r="11" fill="#82CD73" />
        <rect x="17.5" y="25" width="3" height="22" rx="1.5" fill="#2E6F40" />
        <path
          d="M19 32 L13 26 M19 30 L24 25"
          stroke="#2E6F40"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>

      {/* Tree 2 (Tall slender canopy tree) */}
      <g transform="translate(316, 18)">
        <ellipse cx="16" cy="26" rx="14" ry="22" fill="url(#treeCanopy1)" />
        <rect x="14.2" y="42" width="3.5" height="36" rx="1.5" fill="#256338" />
        <path
          d="M16 48 L10 40 M16 44 L22 37"
          stroke="#256338"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>

      {/* Tree 3 (Hero layered canopy tree) */}
      <g transform="translate(348, 8)">
        <circle cx="20" cy="16" r="13" fill="#8BD379" />
        <circle cx="12" cy="28" r="13" fill="#6EC061" />
        <circle cx="28" cy="28" r="13" fill="#5AAE4E" />
        <circle cx="20" cy="24" r="14" fill="#77C669" />
        <rect x="18" y="38" width="4" height="40" rx="2" fill="#1E5631" />
        <path
          d="M20 48 L12 39 M20 44 L28 36"
          stroke="#1E5631"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>

      {/* Tree 4 (Right-most medium canopy tree) */}
      <g transform="translate(384, 28)">
        <ellipse cx="13" cy="20" rx="11" ry="17" fill="url(#treeCanopy2)" />
        <rect x="11.5" y="33" width="3" height="26" rx="1.5" fill="#256338" />
        <path
          d="M13 38 L8 32 M13 36 L18 31"
          stroke="#256338"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      <defs>
        <linearGradient id="hillGrad" x1="330" y1="60" x2="330" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7CC96E" />
          <stop offset="100%" stopColor="#B8E2B0" />
        </linearGradient>
        <linearGradient id="treeCanopy1" x1="16" y1="4" x2="16" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8AD278" />
          <stop offset="100%" stopColor="#52A647" />
        </linearGradient>
        <linearGradient id="treeCanopy2" x1="13" y1="3" x2="13" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#84CE72" />
          <stop offset="100%" stopColor="#4C9E42" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * Illustrated Recycling Banner Graphic (bin, cardboard box, books, metal can, PET bottles, leaves,
 * and Dhaka bridge silhouette) matching sample-ui/Circuvo Recycling Dashboard-1.png.
 * Uses soft radial & linear feather masks so the illustration melts organically into the mint canvas
 * with zero hard rectangular edges.
 */
export function RecyclingHeroArtwork({ className }: { className?: string }) {
  const tCommon = useTranslations("common");
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden select-none pointer-events-none",
        className,
      )}
    >
      <Image
        src="/images/recycling-hero-banner.png"
        alt={tCommon("illustrations.recyclingHeroAlt")}
        width={960}
        height={540}
        className="w-full h-full object-contain object-bottom scale-[1.03] [mask-image:radial-gradient(ellipse_92%_90%_at_55%_52%,black_72%,transparent_100%)]"
        priority
      />
    </div>
  );
}

/**
 * Illustrated Collector Logistics Banner (forest green tricycle van, sorted bundles,
 * GPS route line, and Dhaka skyline) for the Collector Portal.
 * Feathered edges blend seamlessly into the soft mint hero gradient.
 */
export function CollectorLogisticsArtwork({ className }: { className?: string }) {
  const tCommon = useTranslations("common");
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden select-none pointer-events-none",
        className,
      )}
    >
      {/* The picture has a solid light background (no transparency). Sized to its own shape so the soft
          edge fade lands on the picture itself, and multiplied so its near-white background melts into
          whatever green surface it sits on. */}
      <div className="relative aspect-[1376/768] h-full max-h-full max-w-full [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,black_62%,transparent_100%)]">
        <Image
          src="/images/collector-logistics-banner.png"
          alt={tCommon("illustrations.collectorLogisticsAlt")}
          fill
          sizes="(min-width: 1024px) 480px, 90vw"
          className="object-contain mix-blend-multiply"
          priority
        />
      </div>
    </div>
  );
}

/**
 * Botanical two-leaf sprout sticker matching the bottom-left promo card in
 * sample-ui/Circuvo Recycling Dashboard-1.png.
 */
export function BotanicalSproutSticker({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-12 w-14 select-none pointer-events-none", className)}
      aria-hidden="true"
    >
      {/* Left leaf */}
      <path
        d="M28 46 C28 28, 10 22, 6 10 C20 8, 32 18, 30 42"
        fill="url(#sproutLeftGrad)"
      />
      <path
        d="M12 15 C19 21, 25 29, 29 44"
        stroke="#1B6B45"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.45"
      />
      {/* Right larger leaf */}
      <path
        d="M29 48 C29 26, 44 12, 58 8 C58 26, 46 38, 30 44"
        fill="url(#sproutRightGrad)"
      />
      <path
        d="M50 14 C42 22, 34 32, 29 49"
        stroke="#165B3A"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.5"
      />
      {/* Stem */}
      <path
        d="M29 40 L29 53"
        stroke="#1E6B47"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="sproutLeftGrad" x1="6" y1="10" x2="30" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#68C16E" />
          <stop offset="100%" stopColor="#268756" />
        </linearGradient>
        <linearGradient id="sproutRightGrad" x1="58" y1="8" x2="29" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7AD078" />
          <stop offset="100%" stopColor="#1D7A4C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * Illustrated 3D-style multi-tone vector stickers for Material Categories
 * matching the "Material Categories" strip in sample-ui/Circuvo Recycling Dashboard-1.png
 * (Paper stack, Cardboard boxes, PET plastic bottles, Metal pipes, E-Waste PCB, Glass bottles).
 */
export function MaterialCategorySticker({
  category,
  className,
}: {
  category: string;
  className?: string;
}) {
  const upper = category.toUpperCase().split("_")[0]; // sub-type keys ("METAL_COPPER") use the family picture

  if (upper === "PAPER") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        {/* Bottom sheet */}
        <path d="M6 34 L34 44 L58 32 L30 22 Z" fill="#D6D3CD" />
        <path d="M6 34 L34 44 L34 48 L6 38 Z" fill="#B8B3AA" />
        <path d="M34 44 L58 32 L58 36 L34 48 Z" fill="#9E988E" />
        {/* Middle sheet */}
        <path d="M8 27 L35 37 L57 26 L30 16 Z" fill="#EAE7E1" />
        <path d="M8 27 L35 37 L35 41 L8 31 Z" fill="#C7C2B8" />
        <path d="M35 37 L57 26 L57 30 L35 41 Z" fill="#ACA69B" />
        {/* Top newspaper sheet */}
        <path d="M10 20 L36 30 L56 19 L30 9 Z" fill="#FAF8F5" stroke="#D5D0C8" strokeWidth="0.8" />
        <path d="M10 20 L36 30 L36 34 L10 24 Z" fill="#DCD7CE" />
        <path d="M36 30 L56 19 L56 23 L36 34 Z" fill="#BEB8AD" />
        {/* Newspaper headline & columns */}
        <path d="M22 16 L33 20 M19 19 L30 23 M26 14 L38 18" stroke="#8C857B" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (upper === "PLASTIC") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        {/* Back bottle */}
        <rect x="15" y="6" width="7" height="4" rx="1" fill="#1D63B8" />
        <rect x="12" y="12" width="13" height="32" rx="4" fill="url(#petBottleGrad1)" stroke="#7CC0F5" strokeWidth="0.8" />
        <path d="M13 20 H24 M13 27 H24 M13 34 H24" stroke="#62B2F0" strokeWidth="1" opacity="0.6" />
        {/* Front bottle */}
        <rect x="33" y="4" width="8" height="4.5" rx="1.2" fill="#1554A1" />
        <rect x="29" y="10" width="16" height="36" rx="5" fill="url(#petBottleGrad2)" stroke="#5CAEF2" strokeWidth="1" />
        <rect x="29.5" y="21" width="15" height="6" rx="1" fill="#2A7DE1" opacity="0.25" />
        <path d="M30 17 H44 M30 31 H44 M30 37 H44" stroke="#4B9FE8" strokeWidth="1.1" opacity="0.65" />
        <path d="M33 13 V42" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
        <defs>
          <linearGradient id="petBottleGrad1" x1="12" y1="12" x2="25" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E1F3FE" />
            <stop offset="100%" stopColor="#93CEF8" />
          </linearGradient>
          <linearGradient id="petBottleGrad2" x1="29" y1="10" x2="45" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EAF7FF" />
            <stop offset="100%" stopColor="#72BEF5" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  if (upper === "METAL") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        {/* Pipe 1 (bottom left) */}
        <path d="M10 32 L38 14 C41 14, 44 17, 44 21 L16 39 Z" fill="url(#metalPipeGrad)" />
        <ellipse cx="13" cy="35.5" rx="4.5" ry="4.5" fill="#52606D" stroke="#CBD2D9" strokeWidth="1.2" />
        <ellipse cx="13" cy="35.5" rx="2.2" ry="2.2" fill="#1F2933" />
        {/* Pipe 2 (bottom right) */}
        <path d="M22 36 L50 18 C53 18, 56 21, 56 25 L28 43 Z" fill="url(#metalPipeGrad)" />
        <ellipse cx="25" cy="39.5" rx="4.5" ry="4.5" fill="#52606D" stroke="#CBD2D9" strokeWidth="1.2" />
        <ellipse cx="25" cy="39.5" rx="2.2" ry="2.2" fill="#1F2933" />
        {/* Pipe 3 (top stacked) */}
        <path d="M16 23 L44 5 C47 5, 50 8, 50 12 L22 30 Z" fill="url(#metalPipeTopGrad)" />
        <ellipse cx="19" cy="26.5" rx="4.5" ry="4.5" fill="#616E7C" stroke="#E4E7EB" strokeWidth="1.2" />
        <ellipse cx="19" cy="26.5" rx="2.2" ry="2.2" fill="#1F2933" />
        <defs>
          <linearGradient id="metalPipeGrad" x1="12" y1="16" x2="48" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#CBD2D9" />
            <stop offset="50%" stopColor="#9AA5B1" />
            <stop offset="100%" stopColor="#616E7C" />
          </linearGradient>
          <linearGradient id="metalPipeTopGrad" x1="16" y1="6" x2="46" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E4E7EB" />
            <stop offset="55%" stopColor="#9AA5B1" />
            <stop offset="100%" stopColor="#52606D" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  if (upper === "ELECTRONIC") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        <rect x="14" y="10" width="36" height="32" rx="6" fill="#0F5C47" stroke="#229B79" strokeWidth="1.4" />
        <rect x="23" y="17" width="18" height="18" rx="3" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.2" />
        {/* Gold PCB pins */}
        <path
          d="M19 21 H23 M19 26 H23 M19 31 H23 M41 21 H45 M41 26 H45 M41 31 H45 M27 13 V17 M32 13 V17 M37 13 V17 M27 35 V39 M32 35 V39 M37 35 V39"
          stroke="#FBBF24"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="18" cy="14" r="1.5" fill="#6EE7B7" />
        <circle cx="46" cy="38" r="1.5" fill="#6EE7B7" />
      </svg>
    );
  }

  if (upper === "GLASS") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        {/* Emerald glass bottle + jar */}
        <rect x="20" y="6" width="6" height="5" rx="1" fill="#147D64" />
        <path d="M18 16 C18 12, 21 11, 21 11 H25 C25 11, 28 12, 28 16 V44 C28 45.5, 26.5 46, 25 46 H21 C19.5 46, 18 45.5, 18 44 Z" fill="url(#glassGrad1)" stroke="#34D399" strokeWidth="0.9" />
        <rect x="33" y="16" width="14" height="3.5" rx="1" fill="#D97706" />
        <rect x="31" y="19.5" width="18" height="26" rx="4" fill="url(#glassGrad2)" stroke="#5EEAD4" strokeWidth="1" />
        <path d="M35 24 V41" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        <defs>
          <linearGradient id="glassGrad1" x1="18" y1="11" x2="28" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A7F3D0" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <linearGradient id="glassGrad2" x1="31" y1="20" x2="49" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#CCFBF1" />
            <stop offset="100%" stopColor="#2DD4BF" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  if (upper === "ORGANIC") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        {/* Eco compost bin + fresh botanical leaves */}
        <ellipse cx="32" cy="44" rx="18" ry="4" fill="#D0EADF" />
        <path
          d="M19 22 H45 L42 43 C41.7 44.5 40.3 45.5 38.8 45.5 H25.2 C23.7 45.5 22.3 44.5 22 43 L19 22 Z"
          fill="url(#organicBinGrad)"
          stroke="#15803D"
          strokeWidth="0.9"
        />
        <rect x="17" y="18" width="30" height="4.5" rx="2" fill="#15803D" />
        {/* Compost soil mound */}
        <path d="M21 18 C24 13, 40 13, 43 18 Z" fill="#6B4423" />
        {/* Two vibrant green organic leaves sprouting from top */}
        <path
          d="M32 16 C32 8, 22 6, 19 2 C27 1, 33 6, 32 15"
          fill="#4ADE80"
        />
        <path
          d="M32 16 C32 7, 42 4, 47 2 C46 10, 39 15, 32 16"
          fill="#22C55E"
        />
        {/* Leaf emblem on bin front */}
        <path
          d="M32 27 C28 29, 27 34, 32 38 C37 34, 36 29, 32 27 Z"
          fill="#DCFCE7"
          opacity="0.9"
        />
        <defs>
          <linearGradient id="organicBinGrad" x1="19" y1="22" x2="45" y2="45" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#15803D" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  if (upper === "MIXED") {
    return (
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("h-12 w-14 shrink-0 select-none", className)}
        aria-hidden="true"
      >
        {/* Cardboard base + blue bottle + metal cylinder */}
        <path d="M10 26 L26 20 L42 26 L26 32 Z" fill="#E3B778" />
        <path d="M10 26 L26 32 V45 L10 39 Z" fill="#C99755" />
        <path d="M26 32 L42 26 V39 L26 45 Z" fill="#A9793B" />
        <rect x="38" y="8" width="6" height="3.5" rx="1" fill="#1D63B8" />
        <rect x="35" y="12" width="12" height="28" rx="4" fill="#93CEF8" stroke="#3B82F6" strokeWidth="0.9" />
        <ellipse cx="48" cy="36" rx="6" ry="8" fill="#9AA5B1" stroke="#52606D" strokeWidth="1" />
      </svg>
    );
  }

  // Default: Cardboard boxes (matches "Cardboard" / "Other" in sample-ui/Circuvo Recycling Dashboard-1.png)
  return (
    <svg
      viewBox="0 0 64 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-12 w-14 shrink-0 select-none", className)}
      aria-hidden="true"
    >
      {/* Back taller box */}
      <path d="M12 16 L28 9 L44 16 L28 23 Z" fill="#E3B778" />
      <path d="M12 16 L28 23 V42 L12 35 Z" fill="#C99755" />
      <path d="M28 23 L44 16 V35 L28 42 Z" fill="#A9793B" />
      {/* Front smaller box */}
      <path d="M26 24 L41 18 L56 24 L41 30 Z" fill="#E9C38B" />
      <path d="M26 24 L41 30 V46 L26 40 Z" fill="#D2A260" />
      <path d="M41 30 L56 24 V40 L41 46 Z" fill="#B38344" />
      {/* Packing tape strip */}
      <path d="M33 21 L48 27 V32 L45 33.5 V28.5 L30 22.5 Z" fill="#F4DFB9" opacity="0.85" />
    </svg>
  );
}

/**
 * Stylized multi-shade emerald choropleth map of Bangladesh divisions/zones
 * matching the "Geographic Monitoring (Bangladesh)" card in
 * sample-ui/Circuvo Environmental Analytics Dashboard-3.png.
 */
export function BangladeshMapArtwork({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-auto max-h-[230px] select-none pointer-events-none", className)}
      aria-hidden="true"
    >
      {/* Soft background halo */}
      <circle cx="130" cy="140" r="112" fill="url(#bdHaloGrad)" />

      {/* Rangpur (North-West) */}
      <path
        d="M52 24 L96 18 L112 46 L94 74 L56 70 L42 46 Z"
        fill="#A7E3C6"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Rajshahi (Mid-West) */}
      <path
        d="M44 72 L94 74 L106 112 L84 138 L40 126 L32 96 Z"
        fill="#6EE7B7"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Mymensingh (North-Central) */}
      <path
        d="M112 46 L166 48 L174 82 L144 96 L94 74 Z"
        fill="#86EFAC"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Sylhet (North-East) */}
      <path
        d="M166 48 L222 56 L232 92 L196 112 L174 82 Z"
        fill="#4ADE80"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Dhaka Core (Center, Deepest Emerald Hotspot) */}
      <path
        d="M94 74 L144 96 L158 136 L124 162 L84 138 L106 112 Z"
        fill="#0F6E52"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Khulna (South-West) */}
      <path
        d="M46 128 L84 138 L108 164 L102 232 L62 238 L44 186 Z"
        fill="#34D399"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Barishal (South-Central) */}
      <path
        d="M108 164 L148 162 L154 226 L118 238 L102 232 Z"
        fill="#A7F3D0"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Chattogram (South-East) */}
      <path
        d="M144 96 L196 112 L212 162 L230 226 L204 262 L176 218 L154 176 L158 136 Z"
        fill="#16A34A"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Pulse Hotspot Pin over Dhaka */}
      <circle cx="122" cy="122" r="14" fill="#FFFFFF" opacity="0.25" />
      <circle cx="122" cy="122" r="6" fill="#FFFFFF" stroke="#0F6E52" strokeWidth="2.5" />
      {/* Secondary Pin over Chattogram */}
      <circle cx="188" cy="176" r="4.5" fill="#FFFFFF" stroke="#15803D" strokeWidth="2" />
      {/* Secondary Pin over Khulna */}
      <circle cx="76" cy="186" r="4.5" fill="#FFFFFF" stroke="#15803D" strokeWidth="2" />

      <defs>
        <radialGradient id="bdHaloGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(130 140) scale(112)">
          <stop offset="0%" stopColor="#DCFCE7" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#DCFCE7" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/**
 * Custom vector icons for the 3 rows of "Your Recycling Impact" (matching media_1794322842944_58c849b9.jpg)
 */
export function RecycleBadgeIcon() {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E8F5EF] text-[#15803D]">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3L8.5 8.5H11V12H13V8.5H15.5L12 3ZM6.2 11.2L3 16.5L6.5 19.5L8.2 16.7L6.3 15.5L7.8 13L6.2 11.2ZM17.8 11.2L16.2 13L17.7 15.5L15.8 16.7L17.5 19.5L21 16.5L17.8 11.2ZM9.5 16.5V19H14.5V16.5H9.5Z" />
      </svg>
    </div>
  );
}

export function SproutBadgeIcon() {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E8F5EF] text-[#15803D]">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M11 20V12.5C11 9.5 8.5 7 5.5 7H4V8.5C4 11.5 6.5 14 9.5 14H11V20H13V13.5C14.5 13.5 19 12.5 19 7.5V6H17.5C14.2 6 12.3 8 11.5 10.2C10.5 8.2 8.4 7 5.5 7" />
      </svg>
    </div>
  );
}

export function PineTreeBadgeIcon() {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E8F5EF] text-[#15803D]">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2L6 10H9.5L5 16H10.5V21H13.5V16H19L14.5 10H18L12 2Z" />
      </svg>
    </div>
  );
}
