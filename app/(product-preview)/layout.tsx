import type { Metadata } from "next";
import { pageMetadata, siteUrl, storeIcons } from "../../lib/seo";
import ShopLayout, { viewport } from "../(shop)/layout";

export { viewport };
export const metadata: Metadata = {
  ...pageMetadata({ title: "상품 미리보기", description: "오늘온도 관리자용 상품 미리보기", noindex: true }),
  metadataBase: siteUrl,
  icons: storeIcons,
};

export default ShopLayout;
