import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { publicPost, publicPosts } from "./posts.mjs";

export type PostSummary = {
  slug: string;
  title: string;
  description: string;
  category: string;
  cover_src: string;
  cover_alt: string;
  published_at: Date;
  updated_at: Date;
};

export type Post = PostSummary & {
  id: string;
  pull_quote: string;
  body: string;
  faq: { question: string; answer: string }[];
  product_slug: string | null;
};

export async function listPublishedPosts(limit?: number, excludeSlug?: string): Promise<(PostSummary & { body_length: number })[]> {
  await connection();
  return publicPosts(limit, excludeSlug);
}

export const getPublishedPost = cache(async (slug: string): Promise<Post | undefined> => {
  await connection();
  return publicPost(slug);
});

export const postDate = (date: Date) => new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", dateStyle: "long",
}).format(date);

export const readingMinutes = (length: number) => Math.max(1, Math.ceil(length / 450));

export function postDescription(post: Pick<Post, "title" | "description"> & { body?: string }) {
  return post.description || post.body?.trim().replace(/^##\s+/, "").split(/\n\s*\n/, 1)[0].replace(/\s+/g, " ").slice(0, 160) || post.title;
}
