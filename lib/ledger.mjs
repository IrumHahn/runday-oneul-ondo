import { randomBytes } from "node:crypto";
import { database, ShopError, transaction } from "./db.mjs";

export const paymentLabels = { pending: "결제대기", paid: "결제완료", failed: "결제실패", cancelled: "취소", refunded: "환불" };
export const shippingLabels = { pending: "배송대기", preparing: "배송준비", shipped: "배송중", delivered: "배송완료", cancelled: "배송취소" };
export const orderActions = {
  paid: "결제완료",
  preparing: "배송준비",
  shipped: "배송중",
  delivered: "배송완료",
  cancelled: "취소",
  refunded: "환불",
};

export function orderTransitions(order) {
  if (order.payment_status === "pending") return order.toss_profile ? [] : ["paid", "cancelled"];
  if (order.payment_status !== "paid") return [];
  if (order.toss_profile) {
    if (order.shipping_status === "pending") return ["preparing"];
    if (order.shipping_status === "preparing") return ["shipped"];
    if (order.shipping_status === "shipped") return ["delivered"];
    return [];
  }
  switch (order.shipping_status) {
    case "pending": return ["preparing", "cancelled", "refunded"];
    case "preparing": return ["shipped", "cancelled", "refunded"];
    case "shipped": return ["delivered", "refunded"];
    case "delivered": return ["refunded"];
    default: return [];
  }
}

export function catalogProduct(row) {
  const { slug, name, description, options, cover, wearing, mood, highlights, features } = row;
  return {
    slug, name, description, price: row.sale_price ?? row.price, listPrice: row.price,
    options: row.source_sold_out ? options.map((option) => ({ ...option, stock: 0 })) : options,
    cover: { src: cover.src, alt: cover.alt }, wearing, mood, highlights, features,
    imported: Boolean(row.import_source),
    detail: row.shop_detail ? { intro: "", points: [], specs: [], category: "", detailImages: [], ...row.shop_detail, extraPhotos: cover.gallery?.slice(1) ?? [] } : undefined,
  };
}

export async function publicProducts(slug, featured = false) {
  const { rows } = await database().query(
    `SELECT slug, name, description, price, sale_price, options, cover, wearing, mood, highlights, features,
      to_jsonb(products)->'shop_detail' AS shop_detail,
      to_jsonb(products)->>'import_source' AS import_source,
      to_jsonb(products)->'source_sold_out' AS source_sold_out
     FROM products WHERE visible AND deleted_at IS NULL ${slug === undefined ? "" : "AND slug = $1"} ${featured ? "AND featured" : ""} ORDER BY id`,
    slug === undefined ? [] : [slug],
  );
  return rows.map(catalogProduct);
}

export const stockMessage = "선택한 상품의 재고를 장바구니에서 다시 확인해 주세요.";

export function orderLines(items, products) {
  const quantities = new Map();
  for (const item of items) {
    const key = JSON.stringify([item.slug, item.optionId]);
    quantities.set(key, { ...item, quantity: (quantities.get(key)?.quantity ?? 0) + item.quantity });
  }
  return Array.from(quantities.values(), (item) => {
    const product = products.find(({ slug }) => slug === item.slug);
    const option = product?.options.find(({ id }) => id === item.optionId);
    if (!option || product.source_sold_out || item.quantity > option.stock) throw new ShopError(stockMessage);
    const unitPrice = product.sale_price ?? product.price;
    return { ...item, productId: product.id, name: product.name, option: option.label, unitPrice };
  });
}

export async function createOrder(input, tossProfile) {
  return transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [input.requestId]);
    const existing = (await db.query(
      "SELECT number, amount, items, payment_status, toss_profile, toss_payment_key FROM orders WHERE request_id = $1 AND customer_name = $2 AND phone = $3 AND address = $4",
      [input.requestId, input.name, input.phone, input.address],
    )).rows[0];
    if (existing) {
      if (existing.payment_status !== "pending" || existing.toss_profile !== tossProfile || existing.toss_payment_key) {
        throw new ShopError("이미 처리 중이거나 종료된 주문서입니다. 주문 내역을 확인하거나 주문서를 새로 열어 주세요.");
      }
      return existing;
    }

    const slugs = [...new Set(input.items.map(({ slug }) => slug))];
    const { rows: products } = await db.query(
      "SELECT * FROM products WHERE slug = ANY($1) AND visible AND deleted_at IS NULL ORDER BY id FOR UPDATE", [slugs],
    );
    const items = orderLines(input.items, products);
    const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const amount = items.reduce((sum, item) => sum + BigInt(item.unitPrice) * BigInt(item.quantity), 0n);
    const number = "BB-" + randomBytes(10).toString("hex").toUpperCase();
    await db.query(
      `INSERT INTO orders (number, request_id, items, quantity, amount, customer_name, phone, address, toss_profile)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [number, input.requestId, JSON.stringify(items), quantity, amount.toString(), input.name, input.phone, input.address, tossProfile],
    );
    return { number, amount: amount.toString(), items };
  });
}

// For approvals in progress, keep availability reserved without changing the recorded stock.
export async function heldStock(db, productIds) {
  const { rows } = await db.query(`
    SELECT item->>'productId' AS product, item->>'optionId' AS option, sum((item->>'quantity')::int) AS quantity
    FROM orders, jsonb_array_elements(items) AS item
    WHERE payment_status = 'pending' AND toss_payment_key IS NOT NULL AND item->>'productId' = ANY($1::text[])
    GROUP BY 1, 2`, [productIds.map(String)]);
  return new Map(rows.map(({ product, option, quantity }) => [JSON.stringify([product, option]), Number(quantity)]));
}

export async function findOrder(number, phoneLast4) {
  const { rows } = await database().query(
    `SELECT payment_status, shipping_status, carrier, tracking_number FROM orders
     WHERE number = $1 AND right(phone, 4) = $2`,
    [number, phoneLast4],
  );
  return rows[0];
}

/** @param {{ name: string, phone: string, message: string, transcript?: { role: string, text: string }[], session?: string }} inquiry */
export async function createInquiry({ name, phone, message, transcript = [], session }, source = "form") {
  // 챗봇이 먼저 「연락처 미입력」으로 올려 둔 같은 상담이 있으면 그 문의에 이름·연락처를 채운다.
  await database().query(
    `INSERT INTO inquiries (customer_name, phone, message, source, transcript, chat_session) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (chat_session) DO UPDATE SET customer_name = EXCLUDED.customer_name, phone = EXCLUDED.phone,
       message = EXCLUDED.message,
       transcript = CASE WHEN EXCLUDED.transcript = '[]'::jsonb THEN inquiries.transcript ELSE EXCLUDED.transcript END,
       status = 'pending', updated_at = now()`,
    [name, phone, message, source, JSON.stringify(transcript), session || null],
  );
}

/** 챗봇이 답하지 못하고 사장님께 넘긴 상담을 연락처 없이 문의함에 올린다. 같은 상담은 한 건으로 갱신한다.
 * @param {{ session: string, message: string, transcript: { role: string, text: string }[] }} chat */
export async function recordChatHandoff({ session, message, transcript }) {
  await database().query(
    `INSERT INTO inquiries (customer_name, phone, message, source, transcript, chat_session) VALUES ('', '', $1, 'chatbot', $2, $3)
     ON CONFLICT (chat_session) DO UPDATE SET
       message = CASE WHEN inquiries.customer_name = '' THEN EXCLUDED.message ELSE inquiries.message END,
       status = 'pending', updated_at = now()`,
    [message, JSON.stringify(transcript), session],
  );
}

export async function adminProducts() {
  return (await database().query("SELECT * FROM products WHERE deleted_at IS NULL ORDER BY id")).rows;
}

export async function adminProductBySlug(slug) {
  return (await database().query("SELECT * FROM products WHERE slug = $1 AND deleted_at IS NULL", [slug])).rows[0];
}

export async function adminOrders() {
  return (await database().query("SELECT * FROM orders ORDER BY created_at DESC, number")).rows;
}

export async function adminInquiries() {
  return (await database().query("SELECT * FROM inquiries ORDER BY (status = 'pending') DESC, created_at DESC, id DESC")).rows;
}

export async function dashboard() {
  const { rows } = await database().query(`
    WITH today AS (SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul' AS start_at)
    SELECT
      (SELECT count(*) FROM orders WHERE created_at >= today.start_at) AS orders,
      (SELECT COALESCE(sum(amount), 0) FROM orders WHERE paid_at >= today.start_at AND payment_status = 'paid') AS sales,
      (SELECT count(*) FROM inquiries WHERE status = 'pending') AS inquiries,
      (SELECT count(*) FROM products WHERE deleted_at IS NULL
        AND EXISTS (SELECT 1 FROM jsonb_array_elements(options) AS opt WHERE (opt->>'stock')::int <= 5)) AS low_stock
    FROM today`);
  return rows[0];
}

function productText(value, label, max, required = true) {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) {
    throw new ShopError(label + " 값을 확인해 주세요.");
  }
  return value.trim();
}

function wholeNumber(value, label, min, max) {
  if (typeof value === "string" && !/^\d+$/.test(value) || !["number", "string"].includes(typeof value)) {
    throw new ShopError(label + "은(는) 정수로 입력해 주세요.");
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) throw new ShopError(label + " 범위를 확인해 주세요.");
  return number;
}

function webUrl(value, label, allowLocalPhoto = false) {
  const url = productText(value, label, 2048, false);
  if (!url || (allowLocalPhoto && /^\/photos\/[a-zA-Z0-9._-]+$/.test(url))) return url;
  if (!URL.canParse(url) || !["https:", "http:"].includes(new URL(url).protocol)) throw new ShopError(label + " 주소를 확인해 주세요.");
  return url;
}

export function productFields(input) {
  const slug = productText(input.slug, "상품 슬러그", 80);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ShopError("상품 슬러그에 영문 소문자, 숫자, 하이픈을 사용해 주세요.");
  const price = wholeNumber(input.price, "가격", 1, 100000000);
  const salePrice = input.sale_price == null || input.sale_price === "" ? null : wholeNumber(input.sale_price, "할인가", 1, price);
  const name = productText(input.name, "상품명", 120);
  if (!Array.isArray(input.options) || input.options.length < 1 || input.options.length > 50) throw new ShopError("옵션을 1~50개 입력해 주세요.");
  const options = input.options.map((option) => {
    const id = productText(option?.id, "옵션 코드", 60);
    if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(id)) throw new ShopError("옵션 코드는 영문 소문자, 숫자, 하이픈, 밑줄을 사용해 주세요.");
    return { id, label: productText(option?.label, "옵션명", 100), stock: wholeNumber(option?.stock, "재고", 0, 1000000) };
  });
  if (new Set(options.map(({ id }) => id)).size !== options.length) throw new ShopError("옵션 코드는 서로 달라야 합니다.");
  if (typeof input.visible !== "boolean") throw new ShopError("상품 노출 여부를 확인해 주세요.");
  return {
    slug, name, price, sale_price: salePrice, options, visible: input.visible,
    description: productText(input.description, "상품 설명", 4000),
    source_url: webUrl(input.source_url, "출처 URL"),
    cover: { src: webUrl(input.cover?.src, "대표 이미지", true), alt: productText(input.cover?.alt, "사진 대체 텍스트", 160, false) || name },
  };
}

async function lockProduct(db, slug) {
  const product = (await db.query("SELECT * FROM products WHERE slug = $1 AND deleted_at IS NULL FOR UPDATE", [slug])).rows[0];
  if (!product) throw new ShopError("상품을 찾을 수 없습니다.");
  return product;
}

const pageSections = ["story", "facts", "steps", "fit", "days", "package", "questions", "promises", "shipping"];

function pagePhoto(photo, label) {
  if (photo == null || photo === "") return undefined;
  const src = webUrl(photo.src, label, true);
  return src ? { src, alt: productText(photo.alt ?? "", label + " 설명", 160, false) } : undefined;
}

/** 긴 상세페이지 검사. 첫 문장(opening)이 비면 긴 상세를 쓰지 않는다(null). */
export function productPageFields(input) {
  if (input == null) return null;
  const opening = productText(input.opening ?? "", "첫 문장", 200, false);
  if (!opening) return null;
  const list = (value, label, max = 20) => {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > max) throw new ShopError(`${label}은(는) ${max}줄까지 쓸 수 있어요.`);
    return value;
  };
  const lines = (key, label) => list(input[key], label).map((line) => productText(line, label, 500));
  const pairs = (key, label) => list(input[key], label).map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2) throw new ShopError(label + " 형식을 확인해 주세요.");
    return [productText(pair[0], label + " 제목", 120), productText(pair[1], label + " 내용", 1000, false)];
  });
  const headings = {};
  for (const section of pageSections) {
    const heading = input.headings?.[section];
    const kicker = productText(heading?.kicker ?? "", "섹션 작은 제목", 80, false);
    const title = productText(heading?.title ?? "", "섹션 제목", 120, false);
    if (kicker || title) headings[section] = { kicker, title };
  }
  const captions = {};
  for (const key of ["hero", "closeup", "walk"]) {
    const caption = productText(input.captions?.[key] ?? "", "사진 꼬리표", 40, false);
    if (caption) captions[key] = caption;
  }
  const page = {
    opening,
    story: lines("story", "이야기"),
    facts: pairs("facts", "가까이 보기"),
    closeups: list(input.closeups, "가까이 본 사진", 6).map((photo) => pagePhoto(photo, "가까이 본 사진")).filter(Boolean),
    steps: pairs("steps", "처음 쓰는 순서"),
    fit: lines("fit", "맞는 분"),
    skip: lines("skip", "안 맞는 분"),
    days: pairs("days", "두 장면"),
    package: pairs("package", "구성"),
    questions: pairs("questions", "자주 묻는 질문"),
    promises: pairs("promises", "약속"),
    shipping: pairs("shipping", "배송과 교환"),
    headings, captions,
  };
  const heroPhoto = pagePhoto(input.heroPhoto, "첫 화면 사진");
  const walkPhoto = pagePhoto(input.walkPhoto, "순서 옆 사진");
  return { ...page, ...(heroPhoto && { heroPhoto }), ...(walkPhoto && { walkPhoto }) };
}

export function shopDetailFields(input) {
  if (input == null) return null;
  const { intro = "", points = [], specs = [], category = "", detailImages = [] } = input;
  if (!Array.isArray(points) || points.length > 3 || !Array.isArray(specs) || specs.length > 50
      || !Array.isArray(detailImages) || detailImages.length > 60) {
    throw new ShopError("핵심 포인트, 상품정보 표 또는 상세 이미지 개수를 확인해 주세요.");
  }
  const detail = {
    intro: productText(intro, "한 줄 소개", 200, false),
    points: points.map((point) => productText(point, "핵심 포인트", 300)),
    specs: specs.map(({ label, value }) => ({
      label: productText(label, "상품정보 항목", 100),
      value: productText(value, "상품정보 값", 500),
    })),
    category: productText(category, "분류", 100, false),
    detailImages: detailImages.map((photo) => {
      const src = webUrl(photo.src, "상세 이미지", true);
      if (!src) throw new ShopError("상세 이미지 주소를 입력해 주세요.");
      return { src, alt: productText(photo.alt, "사진 대체 텍스트", 160, false) };
    }),
  };
  const page = productPageFields(input.page);
  if (page) detail.page = page;
  return detail.intro || detail.points.length || detail.specs.length || detail.category || detail.detailImages.length || page ? detail : null;
}

export async function saveProduct(input, originalSlug, gallery, shopDetail) {
  const product = productFields(input);
  await transaction(async (db) => {
    const existing = originalSlug ? await lockProduct(db, originalSlug) : null;
    if (!product.cover.src) throw new ShopError("대표 사진을 업로드하거나 이미지 URL을 입력해 주세요.");
    const removed = existing?.options.filter(({ id }) => !product.options.some((option) => option.id === id)) ?? [];
    if (removed.length) {
      const active = await db.query(`
        SELECT 1 FROM orders, jsonb_array_elements(items) AS item
        WHERE payment_status IN ('pending', 'paid') AND shipping_status IN ('pending', 'preparing')
          AND item->>'productId' = $1 AND item->>'optionId' = ANY($2)
        LIMIT 1`, [String(existing.id), removed.map(({ id }) => id)]);
      if (active.rowCount) throw new ShopError("배송 전 주문에 포함된 옵션은 삭제할 수 없습니다.");
    }
    const options = product.options.map((option) => {
      const prior = existing?.options.find(({ id }) => id === option.id);
      return prior ? { ...option, stock: prior.stock } : option;
    });
    // Keep the ordered gallery with the cover. Existing rows only have src and alt.
    const photos = gallery ?? (existing?.cover.gallery && [product.cover, ...existing.cover.gallery.slice(1)]);
    const cover = photos && photos.length > 1 ? { ...product.cover, gallery: photos } : product.cover;
    const wearing = !existing || existing.wearing.src === existing.cover.src ? product.cover : existing.wearing;
    const mood = !existing || existing.mood.src === existing.cover.src ? product.cover : existing.mood;
    const values = [
      product.slug, product.name, product.description, product.price, product.sale_price,
      JSON.stringify(options), JSON.stringify(cover), JSON.stringify(wearing), JSON.stringify(mood),
      existing?.review_pending ? false : product.visible, product.source_url,
      shopDetail === undefined ? existing?.shop_detail ?? null : shopDetailFields(shopDetail),
    ];
    if (existing) {
      await db.query(`UPDATE products SET slug=$1, name=$2, description=$3, price=$4, sale_price=$5,
        options=$6, cover=$7, wearing=$8, mood=$9, visible=$10, source_url=$11, shop_detail=$12 WHERE id=$13`, [...values, existing.id]);
    } else {
      await db.query(`INSERT INTO products (slug,name,description,price,sale_price,options,cover,wearing,mood,visible,source_url,shop_detail)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, values);
    }
  });
}

export async function setVisibility(slug, visible) {
  const result = await database().query("UPDATE products SET visible = $2 WHERE slug = $1 AND deleted_at IS NULL AND (NOT $2 OR NOT COALESCE((to_jsonb(products)->>'review_pending')::boolean, false))", [slug, visible]);
  if (!result.rowCount) throw new ShopError("상품을 찾을 수 없습니다.");
}

export async function publishReviewedProduct(slug) {
  const result = await database().query(
    "UPDATE products SET review_pending = false, visible = true WHERE slug = $1 AND deleted_at IS NULL AND review_pending",
    [slug],
  );
  if (!result.rowCount) throw new ShopError("검수 대기 상품을 찾을 수 없습니다.");
}

export async function deleteProduct(slug) {
  const result = await database().query("UPDATE products SET deleted_at = now(), visible = false WHERE slug = $1 AND deleted_at IS NULL", [slug]);
  if (!result.rowCount) throw new ShopError("상품을 찾을 수 없습니다.");
}

export async function setStock(slug, optionId, value) {
  const stock = wholeNumber(value, "재고", 0, 1000000);
  await transaction(async (db) => {
    const product = await lockProduct(db, slug);
    const option = product.options.find(({ id }) => id === optionId);
    if (!option) throw new ShopError("옵션을 찾을 수 없습니다.");
    const holds = await heldStock(db, [product.id]);
    if (stock < (holds.get(JSON.stringify([String(product.id), option.id])) ?? 0)) {
      throw new ShopError("결제 확인 중인 주문 수량보다 재고를 낮출 수 없습니다.");
    }
    option.stock = stock;
    await db.query("UPDATE products SET options = $1 WHERE id = $2", [JSON.stringify(product.options), product.id]);
  });
}

export async function restoreStock(db, items) {
  const { rows } = await db.query("SELECT id, options FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE", [
    items.map(({ productId }) => productId),
  ]);
  for (const product of rows) {
    const options = product.options.map((option) => ({
      ...option,
      stock: option.stock + (items.find((item) => item.productId === product.id && item.optionId === option.id)?.quantity ?? 0),
    }));
    await db.query("UPDATE products SET options = $1 WHERE id = $2", [JSON.stringify(options), product.id]);
  }
}

export async function updateOrder(number, input) {
  await transaction(async (db) => {
    const order = (await db.query("SELECT * FROM orders WHERE number = $1 FOR UPDATE", [number.toUpperCase()])).rows[0];
    if (!order) throw new ShopError("주문을 찾을 수 없습니다.");
    const next = input.status || "";
    if (next && !orderTransitions(order).includes(next)) throw new ShopError("현재 주문 상태에서 선택할 수 없는 변경입니다. 새로고침해 주세요.");
    const carrier = input.carrier === undefined ? order.carrier : productText(input.carrier, "택배사", 80, false);
    const tracking = input.tracking === undefined ? order.tracking_number : productText(input.tracking, "송장번호", 100, false);
    const closed = ["refunded", "cancelled", "failed"].includes(order.payment_status);
    if (closed) throw new ShopError("종료된 주문입니다.");
    const terminating = next === "refunded" || next === "cancelled";
    const dispatched = ["shipped", "delivered"].includes(order.shipping_status);
    if ((next === "shipped" || dispatched) && (!carrier || !tracking)) throw new ShopError("택배사와 송장번호를 입력해 주세요.");
    if (terminating && !dispatched) await restoreStock(db, order.items);
    const payment = next === "paid" || terminating ? next : order.payment_status;
    const shipping = terminating && !dispatched ? "cancelled"
      : ["preparing", "shipped", "delivered"].includes(next) ? next : order.shipping_status;
    await db.query(`UPDATE orders SET payment_status=$2, shipping_status=$3, carrier=$4, tracking_number=$5,
      paid_at=CASE WHEN $6 THEN now() ELSE paid_at END WHERE number=$1`,
      [order.number, payment, shipping, carrier, tracking, next === "paid"]);
  });
}

export async function answerInquiry(id, reply, status = "answered") {
  if (!/^[1-9]\d{0,17}$/.test(id)) throw new ShopError("문의 번호를 확인해 주세요.");
  if (status !== "pending" && status !== "answered") throw new ShopError("문의 상태를 확인해 주세요.");
  const text = productText(reply, "답변", 4000, status === "answered");
  const result = await database().query("UPDATE inquiries SET reply=$2, status=$3, updated_at=now() WHERE id=$1", [id, text, status]);
  if (!result.rowCount) throw new ShopError("문의를 찾을 수 없습니다.");
}

export async function adminCounts() {
  const { rows } = await database().query(`
    SELECT
      (SELECT count(*) FROM orders WHERE payment_status = 'pending') AS awaiting_payment,
      (SELECT count(*) FROM orders WHERE payment_status = 'paid' AND shipping_status IN ('pending', 'preparing')) AS to_ship,
      (SELECT count(*) FROM inquiries WHERE status = 'pending') AS inquiries,
      (SELECT count(*) FROM products, jsonb_array_elements(options) AS opt
        WHERE deleted_at IS NULL AND (opt->>'stock')::int <= 5) AS low_options`);
  return rows[0];
}
