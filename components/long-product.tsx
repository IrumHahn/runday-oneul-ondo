import Link from "next/link";
import { brand, won } from "../lib/brand";
import type { Photo, Product, ProductPage } from "../lib/types";
import { Gallery } from "./gallery";
import { ProductDetailSections } from "./product-detail";
import { ProductPurchase } from "./purchase";
import { ProductPhoto } from "./store";

/** 같은 사진을 두 번 넣지 않는다(src 기준). */
export function uniquePhotos(photos: (Photo | undefined)[]) {
  const seen = new Set<string>();
  return photos.filter((photo): photo is Photo => !!photo?.src && !seen.has(photo.src) && !!seen.add(photo.src));
}

export function Crumb({ name }: { name: string }) {
  return <nav className="crumb wrap" aria-label="현재 위치">
    <Link href="/">홈</Link><span aria-hidden="true">/</span><Link href="/products">상품</Link><span aria-hidden="true">/</span><span aria-current="page">{name}</span>
  </nav>;
}

export function Disclaimer() {
  return <p className="disclaimer wrap">상품 사진은 AI로 만든 데모 이미지입니다. 실제 상품의 색과 질감은 화면과 다를 수 있습니다.</p>;
}

export function Reviews() {
  return <section className="pdsec" id="reviews">
    <div className="wrap">
      <div className="rvhead">
        <div><p className="kicker"><i>Review</i>구매 후기</p><h2>첫 후기를 <em>기다리고</em> 있어요</h2></div>
        <p className="rvcount"><b>0</b><span>건</span></p>
      </div>
      <p className="rvempty">실제로 구매하신 분이 남긴 후기만 이곳에 싣습니다. 별점과 후기는 지어내지 않습니다.</p>
    </div>
  </section>;
}

export function Related({ products }: { products?: Product[] }) {
  if (!products?.length) return null;
  return <section className="pdsec rel">
    <div className="wrap">
      <p className="kicker"><i>More</i>함께 둘러보기</p>
      <h2>다른 <em>상품</em></h2>
      <ul className="grid">{products.slice(0, 4).map((item) => <li key={item.slug}>
        <Link className="card" href={`/products/${item.slug}`}>
          <span className="im"><ProductPhoto photo={item.cover} sizes="(min-width: 900px) 25vw, 50vw" /></span>
          <span className="nm">{item.name}</span><span className="pr">{won(item.price)}</span>
        </Link>
      </li>)}</ul>
    </div>
  </section>;
}

/** 긴 상세페이지(스토리형 PDP). 직접 만든 상품과 가져온 상품이 같은 틀을 쓴다. */
export function LongProduct({ product, page, preview = false, related }: { product: Product; page: ProductPage; preview?: boolean; related?: Product[] }) {
  const detail = product.detail;
  const own = !product.imported;
  const onSale = product.listPrice !== undefined && product.listPrice > product.price;
  const photos = uniquePhotos([page.heroPhoto ?? product.cover, product.cover, product.wearing, ...page.closeups,
    ...product.features.map(({ photo }) => photo), page.walkPhoto, product.mood, ...(detail?.extraPhotos ?? [])]);
  const facts: [string, string][] = page.package.length ? page.package.slice(0, 4)
    : (detail?.specs ?? []).slice(0, 4).map(({ label, value }) => [label, value]);
  const shipFee = page.shipping.find(([label]) => label.includes("배송비"))?.[1];
  const dispatch = page.shipping.find(([label]) => label.includes("발송") || label.includes("배송 기간"))?.[1];
  const tabs = [
    ["story", "이야기", page.story.length > 0],
    ["points", "특징", page.facts.length > 0 || page.closeups.length > 0],
    ["use", "쓰는 법", page.steps.length > 0],
    ["fit", "맞춤", page.fit.length > 0 || page.skip.length > 0],
    ["spec", "구성·배송", page.package.length > 0 || page.shipping.length > 0],
    ["reviews", "후기", true],
    ["qna", "질문", page.questions.length > 0],
  ] as const;

  return <article className="pdp">
    <Crumb name={product.name} />
    <section className="wrap pd">
      <Gallery photos={photos} />
      <div className="info">
        <p className="cat"><em>{brand.englishName}</em>{detail?.category || (own ? "Tumbler · 470ml" : "")}</p>
        <h1>{product.name}</h1>
        <p className="lede">{page.opening}</p>
        <p className="price">
          {onSale && <del>{won(product.listPrice!)}</del>}
          <b>{won(product.price)}</b>{(shipFee || own) && <span>{shipFee ?? "무료배송"}</span>}
        </p>
        {facts.length > 0 && <dl className="facts">{facts.map(([label, value], index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
        <div id="purchase" tabIndex={-1} className="buy-area">
          {preview && <p className="preview-note">관리자 미리보기에서는 주문할 수 없어요.</p>}
          <div inert={preview}>
            <ProductPurchase product={product} mobileBar={preview ? undefined : "purchase"} generic={!own} showFreeShipping={own} />
          </div>
        </div>
        <div className="ship">
          <p><b>{dispatch ?? "결제를 확인한 뒤 순서대로 보내드립니다."}</b></p>
          <p>정확한 도착일은 주문 상태를 확인한 뒤 안내합니다. <Link href="/orders">주문 조회</Link></p>
        </div>
        {!!detail?.specs.length && <details className="acc">
          <summary>상품 정보</summary>
          <dl>{detail.specs.map(({ label, value }, index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </details>}
        {page.shipping.length > 0 && <details className="acc">
          <summary>배송·교환·환불</summary>
          <dl>{page.shipping.map(([label, copy], index) => <div key={index}><dt>{label}</dt><dd>{copy}</dd></div>)}</dl>
          <Link href="/policy" className="arrow">정책 전문 보기</Link>
        </details>}
      </div>
    </section>

    <nav className="tabs" aria-label="상세 구역">
      <div className="wrap">{tabs.filter(([, , show]) => show).map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</div>
    </nav>

    <ProductDetailSections detail={page} />
    <Reviews />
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
