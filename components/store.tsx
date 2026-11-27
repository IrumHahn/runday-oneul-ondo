import { magazineName } from "../lib/magazine.mjs";
import Image from "next/image";
import Link from "next/link";
import { brand } from "../lib/brand";
import { CartIndicator } from "./cart-indicator";
import type { Photo } from "../lib/types";

export function ProductPhoto({ photo, priority = false, sizes = "(min-width: 760px) 50vw, 100vw" }: {
  photo: Photo;
  priority?: boolean;
  sizes?: string;
}) {
  return <Image src={photo.src} alt={photo.alt} width={1024} height={1024} sizes={sizes} preload={priority} unoptimized />;
}

/** 햇볕에 데워진 원두 한 알 같은 점 + Oneul Ondo 워드마크 + 작은 한글 이름 */
export function BrandLogo() {
  return <span className="ondo-logo">
    <span className="mark" aria-hidden="true" />
    <span className="wm"><em>{brand.englishName}</em><small>{brand.name}</small></span>
  </span>;
}

export function Header() {
  return <>
    <p className="top">텀블러 1개 + 뚜껑 1개<span>·</span>무료배송<span>·</span>결제 확인 후 순서대로 발송</p>
    <header className="site-header">
      <div className="wrap header-inner">
        <Link className="wordmark" href="/" aria-label={`${brand.name} 첫 화면`}><BrandLogo /></Link>
        <nav aria-label="주 메뉴">
          <Link href="/products">상품</Link>
          <Link className="magazine-nav" href="/blog">{magazineName}</Link>
          <Link href="/orders">주문 조회</Link>
          <Link href="/contact">문의</Link>
        </nav>
        <CartIndicator />
      </div>
    </header>
  </>;
}

export function Footer() {
  return <footer className="site-footer">
    <div className="wrap">
      <div className="footer-grid">
        <div>
          <Link href="/" className="wordmark" aria-label={`${brand.name} 첫 화면`}><BrandLogo /></Link>
          <p>{brand.promise}<br />세이지 그린 470ml 텀블러 하나를 천천히 소개합니다.</p>
        </div>
        <div><h2>Shop</h2><Link href="/products">상품 보기</Link><Link href="/cart">장바구니</Link><Link href="/blog">{magazineName}</Link></div>
        <div><h2>Help</h2><Link href="/orders">주문 조회</Link><Link href="/contact">문의 남기기</Link><Link href="/policy">배송·교환·환불</Link></div>
      </div>
      <div className="footer-note">
        <p>상품 사진은 AI로 만든 데모 이미지입니다.</p>
        <dl className="business">
          <div><dt>상호</dt><dd>{brand.name}</dd></div>
          {["대표", "사업자번호", "통신판매업 번호", "주소", "연락처"].map((label) =>
            <div key={label}><dt>{label}</dt><dd>준비 중</dd></div>
          )}
        </dl>
      </div>
    </div>
  </footer>;
}

export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="page-title">{children}</h1>;
}

/** 작은 라벨(eyebrow) + 큰 제목. 제목 안 <em>은 강조색으로 그린다. */
export function SectionHeading({ kicker, index, children }: { kicker: string; index?: string; children: React.ReactNode }) {
  return <><p className="kicker">{index && <i>{index}</i>}{kicker}</p><h2>{children}</h2></>;
}
