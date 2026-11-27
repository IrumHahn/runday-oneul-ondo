import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/store";
import { OrderLookupForm } from "../../../components/support-forms";

export const metadata = pageMetadata({ title: "주문 조회", description: "주문번호와 연락처 뒤 네 자리로 오늘온도 주문 상태를 확인하세요.", path: "/orders", noindex: true });

export default function OrdersPage() {
  return <section className="wrap page narrow"><PageTitle>주문 조회</PageTitle><OrderLookupForm /></section>;
}
