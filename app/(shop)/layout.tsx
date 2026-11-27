import type { Metadata, Viewport } from "next";
import { Footer, Header } from "../../components/store";
import { SupportChat } from "../../components/support-chat";
import { brand } from "../../lib/brand";
import { pageMetadata, siteUrl, storeIcons } from "../../lib/seo";
import { chatCopy } from "../../lib/chat-policy";
import "./globals.css";
import "./support-chat.css";

export const metadata: Metadata = {
  ...pageMetadata({ title: brand.name, description: brand.description }),
  metadataBase: siteUrl,
  icons: storeIcons,
};

export const viewport: Viewport = { themeColor: "#F4F0EA" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko">
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap" />
    </head>
    <body>
      <a className="skip" href="#main">본문 바로가기</a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <SupportChat copy={chatCopy} />
    </body>
  </html>;
}
