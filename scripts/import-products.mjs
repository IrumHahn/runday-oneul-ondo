import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { BlobNotFoundError, head, put } from "@vercel/blob";
import { databaseConfigured, ShopError, shopErrorMessage, transaction } from "../lib/db.mjs";
import { productFields, shopDetailFields } from "../lib/ledger.mjs";

const formats = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
};

async function photoFile(directory, photo, alt) {
  if (typeof photo?.file !== "string" || isAbsolute(photo.file)) throw new ShopError("사진의 상대 경로를 확인해 주세요.");
  const file = await realpath(resolve(directory, photo.file));
  const path = relative(directory, file);
  if (!path || path === ".." || path.startsWith("../") || isAbsolute(path)) throw new ShopError("상품 파일 폴더 안의 사진을 지정해 주세요.");
  const format = formats[extname(file).toLowerCase()];
  const info = await stat(file);
  if (!format || !info.isFile() || !info.size || info.size > 20 * 1024 * 1024) throw new ShopError("사진 형식과 크기(최대 20MB)를 확인해 주세요.");
  return { bytes: await readFile(file), format, alt: photo.alt || alt };
}

async function upload({ bytes, format, alt }) {
  const digest = createHash("sha256").update(bytes).digest("hex");
  const path = `products/imports/${digest}.${format.split("/")[1]}`;
  try {
    try {
      return { src: (await head(path)).url, alt };
    } catch (error) {
      if (!(error instanceof BlobNotFoundError)) throw error;
    }
    try {
      const blob = await put(path, bytes, { access: "public", contentType: format, addRandomSuffix: false });
      return { src: blob.url, alt };
    } catch (error) {
      try { return { src: (await head(path)).url, alt }; } catch { throw error; }
    }
  } catch {
    throw new ShopError("사진을 저장하지 못했습니다. 공개 Blob 연결을 확인해 주세요.");
  }
}

function normalizeSource(value) {
  if (!URL.canParse(value)) throw new ShopError("출처 URL을 확인해 주세요.");
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new ShopError("출처 URL을 확인해 주세요.");
  if (["brand.naver.com", "smartstore.naver.com"].includes(url.hostname) && /^\/[^/]+\/products\/\d+\/?$/.test(url.pathname)) {
    url.protocol = "https:";
    url.search = "";
    url.pathname = url.pathname.replace(/\/$/, "");
  }
  url.hash = "";
  return url.href;
}

async function importOne(item, directory) {
  const sourceUrl = normalizeSource(item.source_url);
  const source = typeof item.import_source === "string" ? item.import_source.trim() : "";
  const original = item.source_original;
  const sourceDate = new Date(item.imported_at);
  if (!source || source.length > 100 || typeof original?.name !== "string" || !original.name.trim()
      || !Number.isInteger(original.price) || original.price <= 0
      || (original.salePrice !== null && (!Number.isInteger(original.salePrice) || original.salePrice <= 0 || original.salePrice > original.price))
      || !Array.isArray(original.category) || !original.category.every((value) => typeof value === "string")
      || !Array.isArray(original.options) || !original.options.every((value) => typeof value === "string")
      || !Number.isFinite(sourceDate.getTime()) || typeof item.source_sold_out !== "boolean") {
    throw new ShopError("판매처, 판매처 원본 값, 수집 시각, 품절 상태를 확인해 주세요.");
  }
  if (!Array.isArray(item.photos) || !item.photos.length || item.photos.length > 10 || !Array.isArray(item.detail_images) || item.detail_images.length > 60) {
    throw new ShopError("상품 사진과 상세 이미지 목록을 확인해 주세요.");
  }
  const product = productFields({
    ...item, source_url: sourceUrl, visible: false, cover: { src: "", alt: "" },
    options: item.options?.length ? item.options : [{ id: "single", label: "단품", stock: item.stock ?? 0 }],
  });
  const photoInputs = [];
  for (const [index, photo] of [...item.photos, ...item.detail_images].entries()) {
    photoInputs.push(await photoFile(directory, photo, `${product.name} 사진 ${index + 1}`));
  }
  const detailInput = { intro: item.intro, points: item.points, specs: item.specs, category: item.category };
  shopDetailFields({ ...detailInput, detailImages: photoInputs.map(({ alt }) => ({ src: "/photos/image.webp", alt })).slice(item.photos.length) });

  return transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1), 731427)", [sourceUrl]);
    const { rows } = await db.query(
      `SELECT id FROM products WHERE deleted_at IS NULL AND (
        source_url = ANY($1) OR ($2 AND rtrim(split_part(split_part(source_url, '?', 1), '#', 1), '/') = $3)
      ) FOR UPDATE`,
      [[...new Set([sourceUrl, item.source_url])], /^https:\/\/(brand|smartstore)\.naver\.com\//.test(sourceUrl), sourceUrl],
    );
    if (rows.length > 1) throw new ShopError("같은 출처 URL의 상품이 여러 개 있습니다.");
    const existing = rows[0];
    if (!existing && (await db.query("SELECT 1 FROM products WHERE slug = $1", [product.slug])).rowCount) {
      throw new ShopError("같은 슬러그가 있습니다. 상품 파일의 슬러그를 확인해 주세요.");
    }
    const photos = [];
    for (const input of photoInputs) photos.push(await upload(input));
    const gallery = photos.slice(0, item.photos.length);
    const [main] = gallery;
    const cover = gallery.length > 1 ? { ...main, gallery } : main;
    const detail = shopDetailFields({ ...detailInput, detailImages: photos.slice(item.photos.length) });
    const values = [product.price, product.sale_price, JSON.stringify(cover), JSON.stringify(original), item.source_sold_out];
    if (existing) {
      await db.query(`UPDATE products SET price=$1, sale_price=$2, cover=$3, source_original=$4, source_sold_out=$5,
        shop_detail=CASE WHEN jsonb_array_length($6::jsonb) = 0 AND shop_detail IS NULL THEN NULL
          ELSE jsonb_set(COALESCE(shop_detail, '{}'::jsonb), '{detailImages}', $6::jsonb) END WHERE id=$7`,
      [...values, JSON.stringify(detail?.detailImages ?? []), existing.id]);
      return "갱신";
    }
    await db.query(`INSERT INTO products (price, sale_price, cover, source_original, source_sold_out, slug, name,
      description, options, wearing, mood, source_url, shop_detail, import_source, imported_at, review_pending, visible)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12,$13,$14,true,false)`,
    [...values, product.slug, product.name, product.description, JSON.stringify(product.options), JSON.stringify(main),
      sourceUrl, detail, source, sourceDate]);
    return "새로 등록";
  });
}

export async function importProducts(path) {
  if (!databaseConfigured() || !process.env.BLOB_READ_WRITE_TOKEN) {
    throw new ShopError("가이드 3장② 2단계에서 가게 장부와 공개 Blob을 먼저 연결해 주세요.");
  }
  const fullPath = await realpath(path);
  let input;
  try { input = JSON.parse(await readFile(fullPath, "utf8")); }
  catch { throw new ShopError("가져올 상품 JSON을 읽을 수 없습니다."); }
  if (!Array.isArray(input?.items)) throw new ShopError("상품 JSON의 items 목록을 확인해 주세요.");
  const result = [];
  for (const item of input.items) {
    const 상품 = item?.name || "상품명 미입력";
    try {
      result.push({ 상품, 결과: await importOne(item, dirname(fullPath)), 사유: "" });
    } catch (error) {
      result.push({ 상품, 결과: "건너뜀", 사유: shopErrorMessage(error, "상품 파일과 장부 연결을 확인해 주세요.") });
    }
  }
  console.table(result);
  if (result.some((row) => row.결과 === "건너뜀")) process.exitCode = 1;
}
