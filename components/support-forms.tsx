"use client";

import { useActionState, useEffect, useState } from "react";
import { submitInquiry, submitLookup } from "../lib/actions";
import { OrderCard, readRecentOrders } from "./order-receipt";

export function OrderLookupForm() {
  const [state, action, pending] = useActionState(submitLookup, { message: "" });
  const [number, setNumber] = useState("");
  const [recent, setRecent] = useState<ReturnType<typeof readRecentOrders>>([]);
  useEffect(() => setRecent(readRecentOrders()), []);
  return <div className="lookup">
    <form className="form" action={action}>
      <p className="muted">주문번호와 주문 시 입력한 연락처 뒤 4자리를 입력해 주세요.</p>
      {recent.length > 0 && <div className="recent-orders">
        <p>이 기기에서 결제한 주문</p>
        {recent.map((item) => <button type="button" key={item.number} className="recent-order"
          aria-pressed={number === item.number} onClick={() => setNumber(item.number)}>
          <strong>{item.number}</strong><span>{item.label}{item.at && ` · ${item.at}`}</span>
        </button>)}
      </div>}
      <label>주문번호<input name="orderNumber" maxLength={60} required placeholder="BB-로 시작하는 번호"
        value={number} onChange={(event) => setNumber(event.target.value)} /></label>
      <label>연락처 뒤 4자리<input name="phoneLast4" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required /></label>
      <button className="button primary" disabled={pending}>조회하기</button>
      <p className="feedback" role="status">{state.message}</p>
    </form>
    {state.order && <OrderCard order={state.order} showCopy={false} />}
  </div>;
}

export function InquiryForm({ connected }: { connected: boolean }) {
  const [state, action, pending] = useActionState(submitInquiry, { message: "" });
  return <form className="form" action={action}>
    <p className="muted">{connected ? "답변에 필요한 연락처를 남겨 주세요." : "문의 접수 서비스 준비 중입니다. 테스트할 때는 예시 정보를 입력해 주세요."}</p>
    <label>이름<input name="name" autoComplete="name" maxLength={60} required /></label>
    <label>연락처<input name="phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
    <label>문의 내용<textarea name="message" rows={6} maxLength={2000} required /></label>
    <button className="button primary" disabled={pending}>문의 남기기</button>
    <p className="feedback" role="status">{state.message}</p>
  </form>;
}
