import type { Metadata } from "next";
import { magazineName } from "./magazine.mjs";
import { brand } from "./brand";
import type { Photo } from "./types";

const productionDomain = "localhost:3000"; // 배포하면 Vercel 대표 주소를 자동으로 써요. 내 주소를 고정하려면 SITE_URL 을 넣어요.
export const siteUrl = new URL(process.env.SITE_URL?.trim() ||
  `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || productionDomain}`);

export const absoluteUrl = (path: string) => new URL(path, siteUrl).href;
export const productPath = (slug: string) => `/products/${encodeURIComponent(slug)}`;
export const postPath = (slug: string) => `/blog/${encodeURIComponent(slug)}`;

export const storeIcons: Metadata["icons"] = {
  icon: [{ url: "/favicon.ico" }, { url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon-32.png", sizes: "32x32", type: "image/png" }],
  apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
};

const standardImage = { src: "/og.png", alt: "오늘온도 로고와 세이지 그린 470ml 텀블러", width: 1200, height: 630 };
export const blogDescription = "출근길 한 잔과 책상 위의 아침, 텀블러를 고르고 쓰는 이야기.";
export const magazineShareTitle = "아침 한 잔의 온도";
export const homeShareTitle = "매일 아침 손에 드는 컵을, 하나로.";

export function magazineImage(key: string, alt: string, updatedAt?: Date) {
  const version = updatedAt ? `?v=${updatedAt.getTime()}` : "";
  return { src: `/magazine-image/${encodeURIComponent(key)}${version}`, alt, width: 1200, height: 630 };
}

export const publicPages = [
  { path: "/", title: brand.name, description: brand.description, image: magazineImage("home", homeShareTitle) },
  { path: "/products", title: "상품", description: "오늘온도에서 판매하는 상품의 사진, 가격과 옵션을 확인하세요." },
  { path: "/blog", title: magazineName, description: blogDescription, image: magazineImage("index", `${magazineName} · ${magazineShareTitle}`) },
  { path: "/policy", title: "배송·교환·환불", description: "오늘온도의 배송비와 발송, 교환 문의, 반품 신청 및 환불 안내입니다." },
  { path: "/contact", title: "문의 남기기", description: "오늘온도 상품과 주문에 관한 문의를 남길 수 있습니다." },
];

export function pageMetadata({
  title, description, path, image = standardImage, type = "website", noindex = false,
}: {
  title: string;
  description: string;
  path?: string;
  image?: Photo & { width?: number; height?: number };
  type?: "website" | "article";
  noindex?: boolean;
}): Metadata {
  const displayTitle = title === brand.name ? title : `${title} | ${brand.name}`;
  const url = path ? absoluteUrl(path) : undefined;
  const imageUrl = absoluteUrl(image.src);
  return {
    title: displayTitle,
    description,
    alternates: url ? { canonical: url } : undefined,
    robots: noindex ? { index: false, follow: false } : undefined,
    openGraph: {
      title: displayTitle, description, type, locale: "ko_KR", siteName: brand.name, url,
      images: [{ url: imageUrl, alt: image.alt, width: image.width, height: image.height }],
    },
    twitter: { card: "summary_large_image", title: displayTitle, description, images: [{ url: imageUrl, alt: image.alt }] },
  };
}

export function mainPageMetadata(path: string): Metadata {
  const page = publicPages.find((item) => item.path === path);
  if (!page) throw new Error(`No public page metadata for ${path}`);
  return pageMetadata(page);
}
