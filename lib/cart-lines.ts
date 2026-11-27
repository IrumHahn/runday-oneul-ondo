import type { CartLine } from "./types";

export function parseCart(value: string): CartLine[] {
  try {
    const entries: unknown = JSON.parse(value);
    if (!Array.isArray(entries)) return [];
    return entries.filter((entry): entry is CartLine =>
      entry && typeof entry.slug === "string" && typeof entry.optionId === "string"
      && Number.isSafeInteger(entry.quantity) && entry.quantity > 0
    );
  } catch {
    return [];
  }
}
