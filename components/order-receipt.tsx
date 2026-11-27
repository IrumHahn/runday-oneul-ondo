"use client";

import { useEffect, useState } from "react";
import { won } from "../lib/brand";
import type { OrderSummary } from "../lib/types";

const recentKey = "bitbal-recent-orders";
type Recent = { number: string; label: string; at: string };

export function readRecentOrders(): Recent[] {
  try {
    const list = JSON.parse(localStorage.getItem(recentKey) ?? "[]");
    return Array.isArray(list) ? list.filter((item) => typeof item?.number === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

/** 결제가 끝난 주문번호를 이 기기에 남겨 둔다(주문 조회에서 바로 고를 수 있게). */
export function RememberOrder({ order }: { order: OrderSummary }) {
  useEffect(() => {
    try {
      const first = order.lines[0];
      const more = order.lines.length > 1 ? ` 외 ${order.lines.length - 1}건` : "";
      const label = `${first?.name ?? "주문"}${more} · ${won(order.amount)}`;
      const list = [{ number: order.number, label, at: order.paidAt || order.orderedAt },
        ...readRecentOrders().filter(({ number }) => number !== order.number)].slice(0, 5);
      localStorage.setItem(recentKey, JSON.stringify(list));
    } catch {}
  }, [order]);
  return null;
}

export function CopyNumber({ number }: { number: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
    } catch {
      const area = document.createElement("textarea");
      area.value = number;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return <button type="button" className="copy-number" onClick={copy} aria-live="polite">
    {copied ? "복사했어요" : "주문번호 복사"}
  </button>;
}

export function OrderCard({ order, showCopy = true }: { order: OrderSummary; showCopy?: boolean }) {
  return <div className="order-card">
    <div className="order-number">
      <span className="muted">주문번호</span>
      <strong>{order.number}</strong>
      {showCopy && <CopyNumber number={order.number} />}
    </div>
    <ul className="order-lines">
      {order.lines.map((line, index) => <li key={index}>
        <span>{line.name}{line.option && <small> · {line.option}</small>}</span>
        <span>{line.quantity}개 · {won(line.unitPrice * line.quantity)}</span>
      </li>)}
    </ul>
    <dl className="order-facts">
      <div><dt>결제 금액</dt><dd><strong>{won(order.amount)}</strong></dd></div>
      <div><dt>결제 상태</dt><dd>{order.payment}{order.method && ` · ${order.method}`}</dd></div>
      <div><dt>배송 상태</dt><dd>{order.shipping}{order.trackingNumber && ` · ${order.carrier} ${order.trackingNumber}`}</dd></div>
      <div><dt>주문하신 분</dt><dd>{order.buyer}</dd></div>
      <div><dt>{order.paidAt ? "결제 시각" : "주문 시각"}</dt><dd>{order.paidAt || order.orderedAt}</dd></div>
    </dl>
  </div>;
}
