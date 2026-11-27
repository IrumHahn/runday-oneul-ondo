import { mainPageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/store";

export const metadata = mainPageMetadata("/policy");

export default function PolicyPage() {
  return <section className="wrap page narrow policy">
    <PageTitle>배송·교환·환불</PageTitle>
    <section className="card"><h2>배송</h2>
    <dl>
      <dt>배송비</dt>
      <dd>텀블러 1개 + 뚜껑 1개, 무료배송. 텀블러는 배송비 없이 보내드립니다.</dd>
      <dt>배송 기간</dt>
      <dd>결제를 확인한 뒤 순서대로 보내드립니다. 정확한 도착일은 주문 상태를 살핀 뒤 안내합니다.</dd>
    </dl>
    </section>
    <section className="card"><h2>교환</h2>
    <p>주문번호와 사유를 확인한 뒤 담당자에게 연결합니다. 교환 가능 여부와 비용은 담당자가 확인해 안내합니다.</p>
    </section>
    <section className="card"><h2>반품</h2>
    <dl>
      <dt>단순 변심</dt>
      <dd>계약 내용을 담은 서면을 받은 날부터 7일 이내에 신청할 수 있습니다. 상품이 더 늦게 도착했다면 받은 날부터 7일입니다. 반품에 드는 비용은 고객이 부담합니다.</dd>
      <dt>오배송 또는 설명과 다른 상품</dt>
      <dd>상품을 받은 날부터 3개월 이내, 그리고 그 사실을 알았거나 알 수 있었던 날부터 30일 이내에 반품을 신청할 수 있습니다. 반품 비용은 쇼핑몰이 부담합니다.</dd>
      <dt>단순 변심 반품이 제한되는 경우</dt>
      <dd>고객 책임으로 상품이 훼손됐거나 사용으로 상품 가치가 현저히 줄어든 경우 등에는 법정 제한 사유가 적용될 수 있습니다. 내용을 확인하려고 포장만 열었다면 반품을 제한하지 않습니다.</dd>
    </dl>
    </section>
    <section className="card"><h2>환불</h2>
    <p>반품 상품이 쇼핑몰에 도착한 날부터 3영업일 이내에 환불합니다. 상품을 공급하지 않았다면 청약철회한 날부터 3영업일 이내에 환불합니다.</p>
    </section>
  </section>;
}
