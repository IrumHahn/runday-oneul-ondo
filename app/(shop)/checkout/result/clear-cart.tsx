"use client";

import { useEffect } from "react";
import { removeOrderedLines } from "../../../../lib/cart";
import { trackPurchase } from "../../../../lib/tracking";
import type { CartLine } from "../../../../lib/types";

export function ClearPaidCart({ orderId, items, total }: { orderId: string; items: CartLine[]; total: number }) {
  useEffect(() => {
    trackPurchase(orderId, items, total);
    const key = `toss-cart-${orderId}`;
    try {
      if (sessionStorage.getItem(key) !== "pending") return;
      sessionStorage.removeItem(key);
      removeOrderedLines(items);
    } catch {}
  }, [orderId, items, total]);
  return null;
}
