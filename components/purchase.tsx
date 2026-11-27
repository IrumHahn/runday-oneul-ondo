"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { brand, won } from "../lib/brand";
import { addToCart } from "../lib/cart";
import { trackAddToCart } from "../lib/tracking";
import type { Product } from "../lib/types";

type PurchaseProduct = Pick<Product, "slug" | "name" | "price" | "options">;

export function ProductPurchase({ product, mobileBar = false, generic = false, showFreeShipping = true }: { product: PurchaseProduct; mobileBar?: boolean | "purchase"; generic?: boolean; showFreeShipping?: boolean }) {
  const { slug, name, price, options } = product;
  const router = useRouter();
  const purchaseLabel = generic ? "장바구니 담기" : brand.purchaseLabel;
  const [optionId, setOptionId] = useState(options.find(({ stock }) => stock > 0)?.id ?? options[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const [showBar, setShowBar] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const option = options.find(({ id }) => id === optionId);
  const limit = Math.min(20, Math.max(0, option?.stock ?? 0));
  const amount = Math.min(quantity, limit || 1);
  const showOptions = !(generic && options.length === 1 && options[0].id === "single");

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    const area = form.current;
    if (!mobileBar || !area) return;

    let purchaseVisible = true;
    const updateBar = () => setShowBar(!purchaseVisible && window.scrollY >= window.innerHeight * .9);
    const observer = new IntersectionObserver(([entry]) => {
      purchaseVisible = entry.isIntersecting;
      updateBar();
    }, { rootMargin: "-64px 0px 0px 0px" });
    observer.observe(area);
    window.addEventListener("scroll", updateBar, { passive: true });
    window.addEventListener("resize", updateBar);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateBar);
      window.removeEventListener("resize", updateBar);
    };
  }, [mobileBar]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!option || !limit) return;
    const buyNow = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "buy";
    window.clearTimeout(timer.current);
    const result = addToCart({ slug, optionId, quantity: amount }, option.stock);
    if (!result.added) {
      setNotice("장바구니에 담은 수량과 합하면 재고를 넘습니다. 장바구니에서 수량을 확인해 주세요.");
      setToast("");
      return;
    }

    trackAddToCart({ slug, quantity: amount }, price);
    setNotice("");
    window.dispatchEvent(new Event("storefront:cart-added"));
    if (buyNow) {
      router.push("/checkout");
      return;
    }
    setToast(result.persisted ? "장바구니에 담았습니다." : "담았습니다. 새로고침하면 장바구니가 비워집니다.");
    timer.current = window.setTimeout(() => setToast(""), 2400);
  }

  return <>
    <form className="buy" ref={form} onSubmit={submit}>
      {showOptions && <div className="opts" role="group" aria-label="상품 옵션">
        {options.map((entry) => {
          const on = entry.id === optionId;
          return <button key={entry.id} type="button" className={on ? "opt on" : "opt"} aria-pressed={on}
            onClick={() => {
              setOptionId(entry.id);
              setQuantity(1);
              setNotice("");
            }}>
            <span className="dot" aria-hidden="true" />
            <span className="t"><b>{entry.label}</b>{!generic && <small>텀블러 1개 + 뚜껑 1개</small>}</span>
            <span className="p">{entry.stock <= 0 ? "품절" : won(price)}</span>
          </button>;
        })}
      </div>}
      <div className="buyrow">
        <div className="qty">
          <button type="button" aria-label="수량 줄이기" disabled={amount <= 1} onClick={() => setQuantity(amount - 1)}>−</button>
          <output aria-label="선택 수량">{amount}</output>
          <button type="button" aria-label="수량 늘리기" disabled={amount >= limit} onClick={() => setQuantity(amount + 1)}>+</button>
        </div>
        <p className="total"><span>합계{showFreeShipping && " · 무료배송"}</span><output>{won(price * amount)}</output></p>
      </div>
      <div className="cta">
        <button className="button primary" name="intent" value="cart" disabled={!limit}>{limit ? purchaseLabel : "품절"}</button>
        <button className="button line" name="intent" value="buy" disabled={!limit}>바로 구매</button>
      </div>
      {!limit && <p className="stock">{generic ? "현재 품절입니다." : brand.soldOut}</p>}
      {notice && <p className="feedback" role="status">{notice}</p>}
    </form>
    <div className="toast-region" role="status">
      {toast && <div className="cart-toast">{toast} <Link href="/cart">장바구니 보기</Link></div>}
    </div>
    {mobileBar && <div className="mobile-buy" data-visible={showBar} inert={!showBar}>
      {mobileBar === "purchase" ? <>
        <div><span>{name}</span><strong>{won(price * amount)}</strong></div>
        <a href="#purchase">구매하기</a>
      </> : <>
        <div><span>{name}</span><strong>{won(price * amount)}</strong></div>
        <button type="button" disabled={!limit} onClick={() => form.current?.requestSubmit()}>{limit ? "담기" : "품절"}</button>
      </>}
      {notice && <p className="mobile-feedback" role="status">{notice}</p>}
    </div>}
  </>;
}
