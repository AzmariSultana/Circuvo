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

export function formatBdt(amount: number): string {
  return `৳${amount.toFixed(2)}`;
}

export function formatAddressParts(address: string): { title: string; subtitle: string | null } {
  if (!address) return { title: "", subtitle: null };
  const segments = address.split(',').map(s => s.trim()).filter(Boolean);
  const uniqueSegments = segments.filter((item, index) => segments.indexOf(item) === index);
  
  return {
    title: uniqueSegments.join(', '),
    subtitle: null
  };
}
