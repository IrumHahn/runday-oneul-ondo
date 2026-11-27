import { pageMetadata } from "../../../../lib/seo";
import Link from "next/link";
import { won } from "../../../../lib/brand";
import { databaseConfigured } from "../../../../lib/db.mjs";
import { tossCheckout } from "../../../../lib/toss";
import { failReason, tossOrder } from "../../../../lib/toss-orders";
import { PageTitle } from "../../../../components/store";
import { ClearPaidCart } from "./clear-cart";
import { receiptByToken } from "../../../../lib/order-receipt";
import { OrderCard, RememberOrder } from "../../../../components/order-receipt";

export const metadata = { ...pageMetadata({ title: "결제 결과", description: "오늘온도 주문의 결제 처리 상태를 확인하세요.", path: "/checkout/result", noindex: true }), referrer: "no-referrer" as const };

export default async function PaymentResult({ searchParams }: PageProps<"/checkout/result">) {
  const query = await searchParams;
  const orderId = typeof query.order === "string" ? query.order : "";
  const token = typeof query.token === "string" ? query.token : "";
  const reason = typeof query.reason === "string" ? query.reason : "";
  const { testLabel } = tossCheckout();
  let order: Awaited<ReturnType<typeof tossOrder>>;
  let unavailable = false;
  try {
    if (databaseConfigured()) order = await tossOrder({ orderId, token });
  } catch {
    unavailable = true;
  }
  const status = order?.payment_status;
  const receipt = status === "paid" || status === "cancelled" || status === "refunded" ? await receiptByToken(orderId, token).catch(() => undefined) : undefined;
  const paid = status === "paid";
  const pending = status === "pending";
  const closed = status === "cancelled" || status === "refunded";
  const title = paid ? "결제완료" : pending || unavailable ? "결제 확인 중" : closed ? "결제 취소" : "결제실패";
  return <section className="wrap page">
    {testLabel && <p className="payment-mode">{testLabel}</p>}
    <PageTitle>{title}</PageTitle>
    <div className={paid || (closed && receipt) ? "card order-result" : "empty card"}>
      {order && !receipt && <p>주문번호 <strong>{order.number}</strong> · {won(Number(order.amount))}</p>}
      {paid && order ? <>
        <ClearPaidCart orderId={order.number} total={Number(order.amount)}
          items={order.items.map(({ slug, optionId, quantity }) => ({ slug, optionId, quantity }))} />
        {receipt && <><RememberOrder order={receipt} /><OrderCard order={receipt} /></>}
        <p>결제가 완료되었습니다. 이 화면을 닫아도 <strong>주문번호와 연락처 뒤 4자리</strong>로 언제든 주문을 확인할 수 있어요.
          이 기기에서는 주문 조회 화면에 이 주문이 자동으로 나와요.</p>
        <div className="result-actions">
          <Link href="/orders" className="button primary">주문 조회</Link>
          <Link href="/products" className="button">계속 둘러보기</Link>
        </div>
      </> : pending || unavailable ? <>
        <p>결제 상태를 확인하고 있습니다. 새 주문을 만들기 전에 이 주문의 상태를 확인해 주세요.</p>
        {order?.toss_payment_key && <a className="button primary"
          href={`/api/checkout/toss/retry?${new URLSearchParams({ order: orderId, token })}`}>결제 상태 다시 확인</a>}
      </> : <>
        {closed && receipt && <OrderCard order={receipt} />}
        <p>{closed ? "결제가 취소된 주문입니다." : query.invalid ? "주문번호 또는 결제 금액을 확인할 수 없습니다." : failReason(reason)}</p>
        <Link href="/checkout" className="button primary">주문서로 돌아가기</Link>
      </>}
    </div>
  </section>;
}
