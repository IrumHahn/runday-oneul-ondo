import type { MetadataRoute } from "next";
import { listPublishedPosts } from "../lib/blog";
import { absoluteUrl, postPath, productPath, publicPages } from "../lib/seo";
import { listProducts } from "../lib/shop";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, posts] = await Promise.all([listProducts(), listPublishedPosts()]);
  return [
    ...publicPages.map(({ path }) => ({ url: absoluteUrl(path) })),
    ...products.map(({ slug }) => ({ url: absoluteUrl(productPath(slug)) })),
    ...posts.map(({ slug, updated_at }) => ({ url: absoluteUrl(postPath(slug)), lastModified: updated_at })),
  ];
}
