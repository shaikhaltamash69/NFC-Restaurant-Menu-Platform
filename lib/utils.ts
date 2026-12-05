import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  const num = Number(amount);
  if (Number.isNaN(num)) return "₹0";
  
  // Show 2 decimals only if there are paise (fractional part)
  const hasPaise = num % 1 !== 0;
  
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function sanitizeFilename(filename: string): string {
  return filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}

/**
 * Convert category names to display case.
 * If a name is entirely uppercase (and has more than 3 letters), convert to Title Case.
 * Mixed-case names are left untouched.
 * 
 * Examples:
 * - "MAIN COURSE" -> "Main Course"
 * - "APPETIZERS" -> "Appetizers"
 * - "Main Course" -> "Main Course" (unchanged)
 * - "ABC" -> "ABC" (3 letters or less, unchanged)
 */
export function toDisplayCase(name: string): string {
  if (!name || name.length === 0) return name;
  
  // If name has more than 3 letters and is entirely uppercase, convert to Title Case
  if (name.length > 3 && name === name.toUpperCase()) {
    return name
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
  
  // Otherwise, return unchanged
  return name;
}
