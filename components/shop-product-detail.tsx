import Link from "next/link";
import { won } from "../lib/brand";
import type { Photo, Product } from "../lib/types";
import { Gallery } from "./gallery";
import { Crumb, Disclaimer, Related, uniquePhotos } from "./long-product";
import { ProductPurchase } from "./purchase";

/** 가져온 상품·사진으로 올린 상품(긴 상세 없이). 08 상세 틀의 윗부분만 쓴다. */
export function ShopProductDetail({ product, preview = false, related, gallery = [] }: { product: Product; preview?: boolean; related?: Product[]; gallery?: Photo[] }) {
  const detail = product.detail;
  const own = !product.imported;
  const points = detail?.points ?? [];
  const photos = uniquePhotos([...gallery, product.cover, product.wearing, product.mood, ...product.features.map(({ photo }) => photo), ...(detail?.extraPhotos ?? [])]);
  const onSale = product.listPrice !== undefined && product.listPrice > product.price;
  return <article className="pdp">
    <Crumb name={product.name} />
    <section className="wrap pd">
      <Gallery photos={photos} />
      <div className="info">
        {detail?.category && <p className="cat">{detail.category}</p>}
        <h1>{product.name}</h1>
        <p className="lede">{detail?.intro || product.description}</p>
        <p className="price">{onSale && <del>{won(product.listPrice!)}</del>}<b>{won(product.price)}</b>{own && <span>무료배송</span>}</p>
        <div id="purchase" tabIndex={-1} className="buy-area">
          {preview && <p className="preview-note">관리자 미리보기에서는 주문할 수 없어요.</p>}
          <div inert={preview}><ProductPurchase product={product} mobileBar={preview ? undefined : "purchase"} generic showFreeShipping={own} /></div>
        </div>
        <div className="ship">
          <p><b>결제를 확인한 뒤 순서대로 보내드립니다.</b></p>
          <p>정확한 도착일은 주문 상태를 확인한 뒤 안내합니다. <Link href="/orders">주문 조회</Link></p>
        </div>
        {!!detail?.specs.length && <details className="acc" open>
          <summary>상품 정보</summary>
          <dl>{detail.specs.map(({ label, value }, index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </details>}
        <details className="acc">
          <summary>배송·교환·환불</summary>
          <p>단순 변심 반품은 상품을 받은 날부터 7일 안에 신청할 수 있습니다. 교환은 주문번호와 사유를 확인한 뒤 담당자가 안내합니다.</p>
          <Link href="/policy" className="arrow">정책 전문 보기</Link>
        </details>
      </div>
    </section>
    {(points.length > 0 || !!product.features.length) && <section className="pdsec tint">
      <div className="wrap">
        <p className="kicker"><i>01</i>살펴볼 점</p>
        <h2>{product.name}의 <em>특징</em></h2>
        <ol className="points">{(points.length ? points.map((copy) => ["", copy]) : product.features.map(({ title, description }) => [title, description]))
          .map(([title, copy], index) => <li key={index}><span className="n">{String(index + 1).padStart(2, "0")}</span>{title && <h3>{title}</h3>}<p>{copy}</p></li>)}</ol>
      </div>
    </section>}
    <section className="pdsec">
      <div className="wrap faqw">
        <div><p className="kicker"><i>Q</i>질문</p><h2>자주 묻는 <em>질문</em></h2>
          <p className="side">주문별 문의는 <Link href="/contact">문의</Link>로 남겨 주세요.</p></div>
        <div className="faq">
          <details><summary>언제 받을 수 있나요?</summary><p>결제를 확인한 뒤 순서대로 보내드립니다. 정확한 도착일은 주문 상태를 살핀 뒤 안내합니다.</p></details>
          <details><summary>교환은 어떻게 문의하나요?</summary><p>주문번호와 교환 사유를 남겨 주세요. 담당자가 가능 여부와 비용을 안내합니다.</p></details>
        </div>
      </div>
    </section>
    {!!detail?.detailImages.length && <section className="pdsec">
      <div className="wrap">
        <details className="shop-detail-images">
          <summary>판매처 상세 이미지 모두 보기</summary>
          <div>{detail.detailImages.map((photo, index) =>
            <img key={index} src={photo.src} alt={photo.alt || `${product.name} 상세 이미지 ${index + 1}`} loading="lazy" decoding="async" />
          )}</div>
        </details>
      </div>
    </section>}
    <Related products={related} />
    <Disclaimer />
  </article>;
}
