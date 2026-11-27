import { listPublishedPosts } from "../../lib/blog";
import { brand } from "../../lib/brand";
import { chatPolicies } from "../../lib/chat-policy";
import { absoluteUrl, postPath, productPath, publicPages } from "../../lib/seo";
import { listProducts } from "../../lib/shop";

const line = (value: string) => value.replace(/\s+/g, " ").trim();
const link = (label: string, path: string, description?: string) =>
  `- [${line(label).replace(/[\[\]\\]/g, "\\$&")}](${absoluteUrl(path)})${description ? `: ${line(description)}` : ""}`;

export async function GET() {
  const [products, posts] = await Promise.all([listProducts(), listPublishedPosts()]);
  const content = [
    `# ${brand.name}`,
    "",
    `> ${brand.promise}`,
    "",
    "## 주요 페이지",
    ...publicPages.map(({ path, title, description }) => link(title, path, path === "/" ? undefined : description)),
    "",
    "## 판매 상품",
    ...products.map(({ slug, name, description }) => link(name, productPath(slug), description)),
    "",
    "## 배송·교환·환불",
    ...chatPolicies.map(({ question, answer }) => `- ${question} ${line(answer)}`),
    "",
    "## 발행한 글",
    ...(posts.length ? posts.map(({ slug, title, description }) => link(title, postPath(slug), description))
      : ["- 아직 발행된 글이 없습니다."]),
  ];
  return new Response(content.join("\n") + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
