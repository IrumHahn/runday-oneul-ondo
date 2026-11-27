import type { Metadata, Viewport } from "next";
import "./admin.css";
import { pageMetadata, siteUrl, storeIcons } from "../../lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({ title: "관리자", description: "오늘온도 상품, 재고, 주문·배송, 블로그 및 고객 문의 관리",
    path: "/admin", noindex: true }),
  metadataBase: siteUrl,
  icons: storeIcons,
};

export const viewport: Viewport = { themeColor: "#F6F5F1" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko">
    <head>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
    </head>
    <body className="admin-body">{children}</body>
  </html>;
}
