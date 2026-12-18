import { formatINR } from "@/lib/utils";

/** Convert a non-negative decimal amount to integer paise without float drift. */
export function toPaise(value: number | string): number {
  const source = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(source)) throw new RangeError("Amount must have at most two decimal places");
  const [rupees, fraction = ""] = source.split(".");
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise)) throw new RangeError("Amount is outside the supported range");
  return paise;
}

export function fromPaise(paise: number): number {
  if (!Number.isSafeInteger(paise)) throw new RangeError("Paise must be a safe integer");
  return paise / 100;
}

export function formatPaiseINR(paise: number): string {
  return formatINR(fromPaise(paise));
}
