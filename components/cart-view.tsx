"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { submitOrder } from "../lib/actions";
import { won } from "../lib/brand";
import { useCart, setCartQuantity } from "../lib/cart";
import { trackCheckoutStart } from "../lib/tracking";
import type { CartLine, Product } from "../lib/types";

import { TossPaymentWidget } from "./toss-payment-widget";

export function CartView({ products, checkout = false, orderRequestId }: {
  products: Product[]; checkout?: boolean; orderRequestId?: string;
}) {
  const { ready, lines } = useCart();
  if (!ready) return <p role="status">장바구니를 불러오는 중입니다.</p>;
  if (!lines.length) return <div className="empty card">
    <p>장바구니가 비어 있습니다.</p>
    <Link href="/products" className="button primary">상품 보기</Link>
  </div>;

  const items = lines.map((line) => {
    const product = products.find(({ slug }) => slug === line.slug);
    const option = product?.options.find(({ id }) => id === line.optionId);
    return { line, product, option };
  });
  const unavailable = items.some(({ option, line }) => !option || option.stock < line.quantity);
  const total = items.reduce((sum, { product, option, line }) => sum + (product && option ? product.price * line.quantity : 0), 0);

  return <div className="basket-layout">
    <div className="basket-lines">
      <ul className="basket-items">
        {items.map(({ line, product, option }) => {
          const inStock = option && option.stock >= line.quantity;
          return <li className="basket-item" key={JSON.stringify([line.slug, line.optionId])}>
            {product && <Link href={`/products/${product.slug}`}>
              <Image src={product.cover.src} alt={product.cover.alt} width={112} height={112} unoptimized />
            </Link>}
            <div className="basket-item-info">
              <h2>{product ? <Link href={`/products/${product.slug}`}>{product.name}</Link> : "판매 정보가 변경된 상품"}</h2>
              {option && <p>{option.label}</p>}
              {product && option && <strong>{won(product.price * line.quantity)}</strong>}
              {!inStock && <p className="stock">{option?.stock ? "재고보다 담은 수량이 많습니다." : "현재 구매할 수 없습니다."}</p>}
              {checkout ? <p>수량 {line.quantity}개</p> : <div className="basket-controls">
                {option && option.stock > 0 && <label>수량
                  <select value={line.quantity} onChange={(event) => setCartQuantity(line, Number(event.target.value))}>
                    {!inStock && <option value={line.quantity} disabled>{line.quantity}</option>}
                    {Array.from({ length: Math.min(option.stock, Math.max(100, line.quantity)) }, (_, index) => <option value={index + 1} key={index}>{index + 1}</option>)}
                  </select>
                </label>}
                <button type="button" className="plain-button" aria-label={`${product?.name ?? "판매 정보가 변경된 상품"} 삭제`} onClick={() => setCartQuantity(line, 0)}>삭제</button>
              </div>}
            </div>
          </li>;
        })}
      </ul>
      {checkout && <Link className="text-link" href="/cart">← 장바구니 수정</Link>}
    </div>
    <section className="summary" aria-label="주문 금액">
      <dl>
        <div><dt>상품 금액</dt><dd>{won(total)}</dd></div>
        <div><dt>배송비</dt><dd>무료배송</dd></div>
        <div className="summary-total"><dt>합계</dt><dd>{won(total)}</dd></div>
      </dl>
      {unavailable ? <p className="stock">구매하려면 장바구니에서 상품과 수량을 확인해 주세요.</p> :
        !checkout && <Link className="button primary full" href="/checkout">주문서 작성</Link>}
    </section>
    {checkout && !unavailable && <CheckoutForm items={lines} total={total} requestId={orderRequestId} />}
  </div>;
}

function CheckoutForm({ items, total, requestId }: { items: CartLine[]; total: number; requestId?: string }) {
  const [state, action, pending] = useActionState(submitOrder, { message: "" });
  const checkoutStarted = useRef(false);
  useEffect(() => {
    if (checkoutStarted.current || !requestId) return;
    checkoutStarted.current = true;
    trackCheckoutStart(items, total);
  }, [items, requestId, total]);
  if (state.payment) return <TossPaymentWidget payment={state.payment} />;
  return <form className="form checkout-form" action={action}>
    <h2>배송 정보</h2>
    <p className="muted">{requestId ? "배송 정보를 입력하면 결제수단을 선택할 수 있습니다." : "결제 준비 중입니다. 테스트할 때는 예시 정보를 입력해 주세요."}</p>
    <input type="hidden" name="items" value={JSON.stringify(items)} />
    {requestId && <input type="hidden" name="requestId" value={requestId} />}
    <label>이름<input name="name" autoComplete="shipping name" maxLength={60} required /></label>
    <label>연락처<input name="phone" type="tel" autoComplete="shipping tel" maxLength={30} placeholder="010-0000-0000" required /></label>
    <label>주소<input name="address" autoComplete="shipping street-address" maxLength={240} placeholder="도로명 주소와 상세 주소" required /></label>
    <button className="button primary" disabled={pending}>{pending ? "처리 중…" : requestId ? "결제수단 선택" : "결제하기"}</button>
    <p className="feedback" role="status">{state.message}</p>
  </form>;
}
