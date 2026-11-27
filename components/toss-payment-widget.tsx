"use client";

import { ANONYMOUS, loadTossPayments, type TossPaymentsWidgets, type WidgetAgreementWidget, type WidgetPaymentMethodWidget } from "@tosspayments/tosspayments-sdk";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { won } from "../lib/brand";
import type { CheckoutPayment } from "../lib/types";

export function TossPaymentWidget({ payment }: { payment: CheckoutPayment }) {
  const { clientKey, amount, orderId, token, orderName } = payment;
  const [ready, setReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const [feedback, setFeedback] = useState("");
  const requesting = useRef(false);
  const widget = useRef<TossPaymentsWidgets>(null);
  const methods = useRef<WidgetPaymentMethodWidget>(null);

  useEffect(() => {
    let active = true;
    let paymentMethods: WidgetPaymentMethodWidget | undefined;
    let agreement: WidgetAgreementWidget | undefined;
    async function load() {
      const sdk = await loadTossPayments(clientKey);
      if (!active) return;
      const widgets = sdk.widgets({ customerKey: ANONYMOUS });
      await widgets.setAmount({ currency: "KRW", value: amount });
      if (!active) return;
      paymentMethods = await widgets.renderPaymentMethods({ selector: "#toss-payment-methods" });
      if (!active) { await paymentMethods.destroy(); return; }
      agreement = await widgets.renderAgreement({ selector: "#toss-payment-agreement" });
      if (!active) { await agreement.destroy(); return; }
      widget.current = widgets;
      methods.current = paymentMethods;
      setReady(true);
    }
    load().catch(() => {
      if (active) setFeedback("결제수단을 불러오지 못했습니다. 주문서를 다시 열어 주세요.");
    });
    return () => {
      active = false;
      widget.current = null;
      methods.current = null;
      void paymentMethods?.destroy().catch(() => {});
      void agreement?.destroy().catch(() => {});
    };
  }, [amount, clientKey]);

  async function pay() {
    if (!widget.current || !methods.current || requesting.current) return;
    requesting.current = true;
    setPaying(true);
    setFeedback("");
    const callback = (outcome: "success" | "fail") => {
      const url = new URL(`/api/checkout/toss/${outcome}`, window.location.origin);
      url.search = new URLSearchParams({ order: orderId, token }).toString();
      return url;
    };
    try {
      const selection = await methods.current.getSelectedPaymentMethod();
      if (selection.method === "VIRTUAL_ACCOUNT") {
        setFeedback("가상계좌 대신 카드, 간편결제 등 즉시 승인되는 결제수단을 선택해 주세요.");
        return;
      }
      try { sessionStorage.setItem(`toss-cart-${orderId}`, "pending"); } catch {}
      await widget.current.requestPayment({
        orderId, orderName, successUrl: callback("success").href, failUrl: callback("fail").href,
      });
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code && ["USER_CANCEL", "PAY_PROCESS_CANCELED", "PAY_PROCESS_ABORTED"].includes(code)) {
        const url = callback("fail");
        url.searchParams.set("code", code);
        window.location.assign(url.href);
        return;
      }
      setFeedback("결제수단과 필수 약관을 확인한 뒤 다시 시도해 주세요.");
    } finally {
      setPaying(false);
      requesting.current = false;
    }
  }

  return <section className="form checkout-form" aria-label="토스페이먼츠 결제">
    <h2>결제수단 선택</h2>
    <p className="muted">주문번호 {orderId} · {won(amount)}</p>
    <div id="toss-payment-methods" />
    <div id="toss-payment-agreement" />
    <button type="button" className="button primary" disabled={!ready || paying} onClick={pay}>
      {paying ? "결제 요청 중…" : `${won(amount)} 결제하기`}
    </button>
    <p className="feedback" role="status">{feedback || (!ready ? "결제수단을 불러오는 중입니다." : "")}</p>
    <Link className="text-link" href="/cart">← 장바구니 수정</Link>
  </section>;
}
