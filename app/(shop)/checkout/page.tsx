import { pageMetadata } from "../../../lib/seo";
import { randomUUID } from "node:crypto";
import { databaseConfigured } from "../../../lib/db.mjs";
import { CartView } from "../../../components/cart-view";
import { PageTitle } from "../../../components/store";
import { tossCheckout } from "../../../lib/toss";
import { listProducts } from "../../../lib/shop";

export const metadata = pageMetadata({ title: "주문서", description: "오늘온도 주문에 필요한 배송 정보를 입력하고 결제를 진행하세요.", path: "/checkout", noindex: true });

export default async function CheckoutPage() {
  const { testLabel } = tossCheckout();
  return <section className="wrap page">{testLabel && <p className="payment-mode">{testLabel}</p>}<PageTitle>주문서</PageTitle>
    <CartView products={await listProducts()} checkout orderRequestId={databaseConfigured() ? randomUUID() : undefined} />
  </section>;
}
