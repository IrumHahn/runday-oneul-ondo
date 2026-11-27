import magazinePosts from "../data/magazine-posts.json" with { type: "json" };
import postReplacements from "../data/blog-replacements.json" with { type: "json" };
import { magazineCategories, magazinePhotos } from "./magazine.mjs";
import { database, databaseConfigured, ShopError } from "./db.mjs";

function postText(value, label, max, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if ((!text && required) || text.length > max || text.includes("\0")) {
    throw new ShopError(`${label} 항목을 확인해 주세요. 최대 ${max}자까지 입력할 수 있어요.`);
  }
  return text;
}

export async function savePost(input, { id = "", status = "draft" } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new ShopError("글 JSON은 객체여야 합니다.");
  if (status !== "draft" && status !== "published") throw new ShopError("글 상태를 확인해 주세요.");
  if (id && !/^[1-9][0-9]{0,18}$/.test(id)) throw new ShopError("글 번호를 확인해 주세요.");
  const published = status === "published";
  const slug = postText(input.slug, "글 주소", 100);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ShopError("글 주소는 소문자 영문·숫자·하이픈으로 입력해 주세요.");
  const title = postText(input.title, "제목", 140);
  const description = postText(input.description, "요약", 250, published);
  const body = postText(input.body, "본문", 30000, published);
  if (published && /^##\s/.test(body)) throw new ShopError("본문 첫 문단에 제목의 답을 먼저 적어 주세요.");
  const productSlug = postText(input.product_slug, "관련 상품", 160, published);
  const category = postText(input.category, "글 종류", 30, false);
  const coverSrc = postText(input.cover_src, "대표 사진", 160, false);
  const coverAlt = postText(input.cover_alt, "사진 설명", 200, false);
  const pullQuote = postText(input.pull_quote, "뽑은 문장", 250, false);
  if (category && !magazineCategories.includes(category)) throw new ShopError("글 종류를 확인해 주세요.");
  if (coverSrc && !magazinePhotos.some(({ src }) => src === coverSrc)) throw new ShopError("대표 사진을 확인해 주세요.");
  const entries = input.faq ?? [];
  if (!Array.isArray(entries) || entries.length > 3) throw new ShopError("FAQ는 최대 3개까지 입력할 수 있어요.");
  const faq = entries.map((entry) => ({
    question: postText(entry?.question, "FAQ 질문", 200, false),
    answer: postText(entry?.answer, "FAQ 답변", 1500, false),
  })).filter(({ question, answer }) => question || answer);
  if (published && (faq.length !== 3 || faq.some(({ question, answer }) => !question || !answer) ||
      new Set(faq.map(({ question }) => question.replace(/\s+/g, "").toLowerCase())).size !== 3)) {
    throw new ShopError("서로 다른 FAQ 질문과 답변을 세 개 모두 입력해 주세요.");
  }

  const db = database();
  const fields = [slug, title, description, body, JSON.stringify(faq), productSlug || null, published, category, coverSrc, coverAlt, pullQuote];
  try {
    const { rows: [post] } = id ? await db.query(
      `UPDATE posts SET slug=$1, title=$2, description=$3, body=$4, faq=$5, product_slug=$6,
         published_at=CASE WHEN $7 THEN COALESCE(published_at, now()) ELSE NULL END, updated_at=now(), category=$8, cover_src=$9, cover_alt=$10, pull_quote=$11
       WHERE id=$12 AND (NOT $7 OR EXISTS (SELECT 1 FROM products WHERE slug=$6 AND visible AND deleted_at IS NULL))
       RETURNING id, slug, published_at`,
      [...fields, id],
    ) : await db.query(
      `INSERT INTO posts (slug,title,description,body,faq,product_slug,published_at,category,cover_src,cover_alt,pull_quote)
       SELECT $1,$2,$3,$4,$5,$6,CASE WHEN $7 THEN now() END,$8,$9,$10,$11
       WHERE NOT $7 OR EXISTS (SELECT 1 FROM products WHERE slug=$6 AND visible AND deleted_at IS NULL)
       RETURNING id, slug, published_at`,
      fields,
    );
    if (!post) throw new ShopError(published ? "수정할 글과 공개 상태인 관련 상품을 확인해 주세요." : "수정할 글을 찾을 수 없어요.");
    return post;
  } catch (error) {
    if (error?.code === "23505" && error.constraint === "posts_slug_key") throw new ShopError("이미 사용한 글 주소예요.");
    if (error?.code === "23503") throw new ShopError("관련 상품을 찾을 수 없어요.");
    throw error;
  }
}

const seedPosts = magazinePosts.map((post) => ({
  ...post,
  id: post.slug,
  published_at: new Date(post.published_at),
  updated_at: new Date(post.updated_at),
}));

export function replacementPostSlug(slug) {
  return Object.hasOwn(postReplacements, slug) ? postReplacements[slug] : undefined;
}

/** @param {number | undefined} limit
 * @param {string | null} [excludeSlug]
 */
export async function publicPosts(limit, excludeSlug = null) {
  if (!databaseConfigured()) return seedPosts.filter(({ slug }) => slug !== excludeSlug).slice(0, limit).map((post) => ({ ...post, body_length: post.body.length }));
  const { rows } = await database().query(
    `SELECT slug,title,description,char_length(body) AS body_length,category,cover_src,cover_alt,published_at,updated_at
     FROM posts AS post
     WHERE published_at <= now() AND ($2::text IS NULL OR slug <> $2)
       AND NOT EXISTS (
         SELECT 1 FROM posts AS replacement
         WHERE replacement.slug = ($3::jsonb ->> post.slug) AND replacement.published_at <= now()
       )
     ORDER BY published_at DESC, id DESC LIMIT $1`,
    [limit ?? null, excludeSlug, JSON.stringify(postReplacements)],
  );
  return rows;
}

export async function publicPost(slug) {
  if (!databaseConfigured()) return seedPosts.find((post) => post.slug === slug);
  const { rows } = await database().query("SELECT * FROM posts WHERE slug=$1 AND published_at <= now()", [slug]);
  return rows[0];
}

export async function adminPosts() {
  const { rows } = await database().query("SELECT id,slug,title,published_at,updated_at FROM posts ORDER BY updated_at DESC, id DESC");
  return rows;
}

export async function adminPost(slug) {
  const { rows } = await database().query("SELECT * FROM posts WHERE slug=$1", [slug]);
  return rows[0];
}
