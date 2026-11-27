import { readFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { closeDatabase, shopErrorMessage, transaction } from "../lib/db.mjs";

nextEnv.loadEnvConfig(process.cwd());
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

async function migrateChatKnowledge(db, versions) {
  if (versions.has("010_chat_knowledge_tools")) return;
  if (!versions.has("004_chat_knowledge")) {
    const { rows } = await db.query("SELECT to_regclass('knowledge') AS name");
    if (!rows[0].name) throw new Error("Chat knowledge schema is missing");
  }
  await db.query("SELECT pg_advisory_xact_lock(731426, 2)");
  await db.query(await read("../db/010_chat_knowledge_tools.sql"));
  const { rowCount: mainVisible } = await db.query(
    "SELECT 1 FROM products WHERE slug = 'daily-tumbler' AND visible AND deleted_at IS NULL",
  );
  const drafts = JSON.parse(await read("../data/chat-knowledge-drafts.json"));
  for (const { question, answer, aliases } of mainVisible ? drafts : drafts.slice(2, 7)) {
    const key = question.normalize("NFKC").toLowerCase().replace(/\s+/g, "").replace(/[?.!]+$/, "");
    await db.query(
      `INSERT INTO knowledge (question, question_key, answer, aliases, source)
       SELECT $1, $2, $3, $4, 'draft' WHERE (SELECT count(*) FROM knowledge) < 300
       ON CONFLICT (question_key) DO NOTHING`,
      [question, key, answer, aliases],
    );
  }
  await db.query("INSERT INTO shop_migrations (version) VALUES ('010_chat_knowledge_tools')");
}

try {
  const schema = await read("../db/schema.sql");
  const products = JSON.parse(await read("../data/seed.json"));

  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(731426, 1)");
    await db.query("CREATE TABLE IF NOT EXISTS shop_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const applied = await db.query("SELECT version FROM shop_migrations");
    const versions = new Set(applied.rows.map(({ version }) => version));

    if (process.argv.includes("--chat-knowledge-only")) {
      await migrateChatKnowledge(db, versions);
      return;
    }

    if (!versions.has("001_schema")) {
      await db.query(schema);
      await db.query("INSERT INTO shop_migrations (version) VALUES ('001_schema')");
    }
    if (!versions.has("002_toss_payments")) {
      await db.query(await read("../db/002_toss_payments.sql"));
      await db.query("INSERT INTO shop_migrations (version) VALUES ('002_toss_payments')");
    }
    if (!versions.has("003_inquiry_transcript")) {
      await db.query(await read("../db/003_inquiry_transcript.sql"));
      await db.query("INSERT INTO shop_migrations (version) VALUES ('003_inquiry_transcript')");
    }
    if (!versions.has("004_chat_knowledge")) {
      await db.query(await read("../db/004_chat_knowledge.sql"));
      await db.query("INSERT INTO shop_migrations (version) VALUES ('004_chat_knowledge')");
    }
    if (!versions.has("005_inquiry_chat_session")) {
      await db.query(await read("../db/005_inquiry_chat_session.sql"));
      await db.query("INSERT INTO shop_migrations (version) VALUES ('005_inquiry_chat_session')");
    }
    if (!versions.has("006_product_imports")) {
      await db.query(await read("../db/006_product_imports.sql"));
      await db.query("INSERT INTO shop_migrations (version) VALUES ('006_product_imports')");
    }
    if (!versions.has("001_catalog_seed")) {
      for (const product of products) {
        await db.query(
          `INSERT INTO products (slug, name, description, price, options, cover, wearing, mood, highlights, features, visible, featured)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,$1 = 'daily-tumbler') ON CONFLICT (slug) DO NOTHING`,
          [product.slug, product.name, product.description, product.price, ...[
            product.options, product.cover, product.wearing, product.mood, product.highlights, product.features,
          ].map((value) => JSON.stringify(value))],
        );
      }
      await db.query("INSERT INTO shop_migrations (version) VALUES ('001_catalog_seed')");
    }
    if (!versions.has("007_product_pages")) {
      // 코드(data/product-details.ts)에 있던 긴 상세페이지를 장부로 옮긴다. 이후에는 관리자에서 고친다.
      const { productDetails } = await import("../data/product-details.ts");
      for (const [slug, page] of Object.entries(productDetails)) {
        await db.query(
          `UPDATE products SET shop_detail = COALESCE(shop_detail, '{}'::jsonb) || jsonb_build_object('page', $2::jsonb)
           WHERE slug = $1 AND (shop_detail IS NULL OR NOT shop_detail ? 'page')`,
          [slug, JSON.stringify(page)],
        );
      }
      await db.query("INSERT INTO shop_migrations (version) VALUES ('007_product_pages')");
    }
    if (!versions.has("008_blog_posts")) {
      await db.query(await read("../db/008_blog_posts.sql"));
      await db.query("INSERT INTO shop_migrations (version) VALUES ('008_blog_posts')");
    }
    if (!versions.has("009_magazine")) {
      await db.query(await read("../db/009_magazine.sql"));
      const posts = JSON.parse(await read("../data/magazine-posts.json"));
      for (const [index, post] of posts.entries()) {
        await db.query(
          `INSERT INTO posts (slug,title,description,body,faq,product_slug,published_at,updated_at,category,cover_src,cover_alt,pull_quote)
           VALUES ($1,$2,$3,$4,$5,$6,now() - $7::int * interval '1 second',now(),$8,$9,$10,$11) ON CONFLICT (slug) DO NOTHING`,
          [post.slug, post.title, post.description, post.body, JSON.stringify(post.faq), post.product_slug,
            index, post.category, post.cover_src, post.cover_alt, post.pull_quote],
        );
      }
      await db.query("INSERT INTO shop_migrations (version) VALUES ('009_magazine')");
    }
    await migrateChatKnowledge(db, versions);
  });

  console.log("장부 스키마와 초기 상품을 확인했습니다.");
} catch (error) {
  console.error(shopErrorMessage(error, "장부 초기화에 실패했습니다. 연결과 권한을 확인해 주세요."));
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
