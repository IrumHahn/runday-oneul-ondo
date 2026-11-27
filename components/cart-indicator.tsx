"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "../lib/cart";

export function CartIndicator() {
  const { lines } = useCart();
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const [added, setAdded] = useState(0);

  useEffect(() => {
    function onAdded() {
      setAdded((previous) => previous + 1);
    }
    window.addEventListener("storefront:cart-added", onAdded);
    return () => window.removeEventListener("storefront:cart-added", onAdded);
  }, []);

  return <Link className="cart-pill" href="/cart">
    장바구니 <span key={added} className={added ? "cart-count pop" : "cart-count"}>{count}</span>
  </Link>;
}
