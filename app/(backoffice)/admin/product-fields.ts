import type { DetailItem, PageSection, Photo, Product, ProductPage } from "../../../lib/types";

export const photoLimit = 10;
export const photoBytes = 4 * 1024 * 1024;
export const photoTypes = ["image/jpeg", "image/png", "image/webp"];

const initial = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const medial = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const final = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];

export function slugFromName(name: string) {
  const slug = name.normalize("NFC").replace(/[가-힣]/g, (character) => {
    const syllable = character.charCodeAt(0) - 0xac00;
    return initial[Math.floor(syllable / 588)] + medial[Math.floor(syllable % 588 / 28)] + final[syllable % 28];
  }).normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "");
  return slug === "new" ? "new-product" : slug || (name.trim() ? "product" : "");
}

function isWebUrl(value: string) {
  return /^https?:\/\//i.test(value) && URL.canParse(value);
}

export function formatOptions(options: Product["options"]) {
  return options.map(({ id, label, stock }) =>
    `${id} | ${label.replace(/\\/g, "\\\\").replace(/\r/g, "\\r").replace(/\n/g, "\\n")} | ${stock}`,
  ).join("\n");
}

export function parseProductForm(data: FormData, photos: (Photo & { file?: File })[]) {
  const errors: Record<string, string> = {};
  const read = (key: string) => String(data.get(key) ?? "").trim();
  const slug = read("slug");
  const name = read("name");
  const description = read("description");
  const price = read("price");
  const salePrice = read("sale_price");
  const sourceUrl = read("source_url");
  const noOptions = data.has("noOptions");
  const lines = read("options").split(/\r?\n/);
  const options = [];
  const codes = new Set<string>();
  if (!name || name.length > 120) errors.name = "상품명을 1~120자로 입력해 주세요.";
  if (!description || description.length > 4000) errors.description = "상품 설명을 1~4,000자로 입력해 주세요.";
  if (!slug || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    errors.slug = "영문 소문자와 숫자를 사용하고, 단어 사이만 붙임표(-)로 이어 주세요. 최대 80자예요.";
  }
  if (slug === "new") errors.slug = "new는 등록 화면에서 사용 중이에요. 다른 주소 이름을 입력해 주세요.";
  if (!/^\d+$/.test(price) || Number(price) < 1 || Number(price) > 100000000) errors.price = "쉼표나 원 표시 없이 1~100,000,000 사이 숫자만 입력해 주세요.";
  if (salePrice && (!/^\d+$/.test(salePrice) || Number(salePrice) < 1 || Number(salePrice) > 100000000 || (!errors.price && Number(salePrice) > Number(price)))) {
    errors.sale_price = "숫자만 입력해 주세요. 1원 이상이고 판매가 이하여야 해요.";
  }
  if (sourceUrl && (sourceUrl.length > 2048 || !isWebUrl(sourceUrl))) errors.source_url = "https:// 또는 http://로 시작하는 주소를 입력해 주세요. 최대 2,048자예요.";

  for (const [index, line] of (noOptions ? [] : lines).entries()) {
    if (!line.trim()) continue;
    const first = line.indexOf("|");
    const last = line.lastIndexOf("|");
    const id = line.slice(0, first).trim();
    const label = line.slice(first + 1, last).trim().replace(/\\([\\rn])/g, (_, character: string) =>
      character === "n" ? "\n" : character === "r" ? "\r" : "\\",
    );
    const stock = line.slice(last + 1).trim();
    let issue = "";
    if (first < 0 || first === last) issue = "옵션 코드 | 옵션명 | 재고 순서로 입력해 주세요.";
    else if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(id) || id.length > 60) issue = "옵션 코드는 영문 소문자와 숫자로 써 주세요. 단어 사이에는 - 또는 _를 쓸 수 있어요. 최대 60자예요.";
    else if (!label || label.length > 100) issue = "옵션명을 1~100자로 입력해 주세요.";
    else if (!/^\d+$/.test(stock) || Number(stock) > 1000000) issue = "재고는 0~1,000,000 사이 숫자만 입력해 주세요.";
    else if (codes.has(id)) issue = `‘${id}’ 코드가 이미 위에 있어요. 코드마다 다르게 입력해 주세요.`;
    if (issue) {
      errors.options = `${index + 1}번째 줄. ${issue}`;
      break;
    }
    codes.add(id);
    options.push({ id, label, stock });
  }
  if (noOptions) {
    const stock = read("singleStock");
    if (!/^\d+$/.test(stock) || Number(stock) > 1000000) errors.singleStock = "재고는 0~1,000,000 사이 숫자로 입력해 주세요.";
    options.push({ id: "single", label: "단품", stock: Number(stock) });
  }
  if (!errors.options && (!options.length || options.length > 50)) errors.options = "옵션을 한 줄에 하나씩, 1~50개 입력해 주세요.";

  if (!photos.length || photos.length > photoLimit) errors.photos = `사진을 1~${photoLimit}장 추가해 주세요.`;
  for (const [index, { src, alt, file }] of photos.entries()) {
    if (file) {
      if (!photoTypes.includes(file.type)) errors[`photo-${index}`] = "JPEG, PNG, WebP 사진을 골라 주세요.";
      else if (!file.size || file.size > photoBytes) errors[`photo-${index}`] = "비어 있지 않은 4MB 이하 사진을 골라 주세요.";
    } else if (!src || src.length > 2048 || (!/^\/photos\/[a-zA-Z0-9._-]+$/.test(src) && !isWebUrl(src))) {
      errors[`photo-${index}`] = "/photos/로 시작하는 기존 사진 경로 또는 https:// 사진 주소를 입력해 주세요.";
    }
    if (alt.length > 160) errors[`alt-${index}`] = "사진 설명은 160자 이내로 입력해 주세요.";
  }

  return {
    errors,
    product: {
      slug, name, description, price, sale_price: salePrice, options, source_url: sourceUrl,
      visible: data.has("visible"), cover: photos[0],
    },
  };
}

// ── 긴 상세페이지 ────────────────────────────────────────────
export const pageSectionLabels: [PageSection, string][] = [
  ["story", "이야기"], ["facts", "가까이 보기"], ["steps", "처음 쓰는 순서"], ["fit", "맞는 분·안 맞는 분"],
  ["days", "두 장면"], ["package", "구성"], ["questions", "자주 묻는 질문"], ["promises", "약속"], ["shipping", "배송과 교환"],
];

const pageLines = (text: string) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
const splitPair = (line: string): [string, string] => {
  const at = line.indexOf("|");
  return at < 0 ? [line.trim(), ""] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
};
const photoFrom = (line: string): Photo | undefined => {
  const [src, alt] = splitPair(line);
  return src ? { src, alt } : undefined;
};

/** 입력칸 → 긴 상세페이지. 첫 문장이 비면 null(긴 상세를 쓰지 않음). */
export function parsePageForm(data: FormData): ProductPage | null {
  const read = (key: string) => String(data.get(key) ?? "").trim();
  const opening = read("page_opening");
  if (!opening) return null;
  const headings: ProductPage["headings"] = {};
  for (const [section] of pageSectionLabels) {
    const kicker = read(`head_${section}_kicker`);
    const title = read(`head_${section}_title`);
    if (kicker || title) headings[section] = { kicker, title };
  }
  const captions = { hero: read("cap_hero"), closeup: read("cap_closeup"), walk: read("cap_walk") };
  return {
    opening,
    heroPhoto: photoFrom(read("page_hero")),
    story: pageLines(read("page_story")),
    facts: pageLines(read("page_facts")).map(splitPair),
    closeups: pageLines(read("page_closeups")).map(photoFrom).filter((photo): photo is Photo => Boolean(photo)),
    walkPhoto: photoFrom(read("page_walk")),
    steps: pageLines(read("page_steps")).map(splitPair),
    fit: pageLines(read("page_fit")),
    skip: pageLines(read("page_skip")),
    days: pageLines(read("page_days")).map(splitPair),
    package: pageLines(read("page_package")).map(splitPair),
    questions: pageLines(read("page_questions")).map(splitPair),
    promises: pageLines(read("page_promises")).map(splitPair),
    shipping: pageLines(read("page_shipping")).map(splitPair),
    headings,
    captions,
  };
}

export const pairText = (items: DetailItem[] | undefined) => (items ?? []).map(([label, copy]) => `${label} | ${copy}`).join("\n");
export const photoText = (photo: Photo | undefined) => photo ? `${photo.src} | ${photo.alt}` : "";
