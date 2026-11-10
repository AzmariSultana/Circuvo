export type ClassValue = string | number | boolean | null | undefined | ClassValue[];

export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];

  const walk = (value: ClassValue) => {
    if (!value) return;
    if (Array.isArray(value)) {
      value.forEach(walk);
    } else {
      out.push(String(value));
    }
  };

  inputs.forEach(walk);
  return out.join(" ");
}

export function formatAddressParts(
  address: string | null | undefined,
  fallback?: string | null,
): { title: string; subtitle: string | null } {
  const source = address && address.trim().length > 0 ? address : (fallback ?? "");
  if (!source.trim()) return { title: "", subtitle: null };
  const segments = source.split(",").map((s) => s.trim()).filter(Boolean);
  const uniqueSegments = segments.filter((item, index) => segments.indexOf(item) === index);

  return {
    title: uniqueSegments.join(", "),
    subtitle: null,
  };
}
