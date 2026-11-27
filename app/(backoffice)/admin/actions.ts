"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminSession, endAdminSession, hasAdminSession } from "../../../lib/admin-session";
import { database, databaseConfigured, ShopError, shopErrorMessage } from "../../../lib/db.mjs";
import { answerInquiry, deleteProduct, productFields, publishReviewedProduct, saveProduct, setStock, setVisibility, updateOrder } from "../../../lib/ledger.mjs";
import { savePost } from "../../../lib/posts.mjs";
import { deleteKnowledgeCard, saveKnowledgeCard, setKnowledgeEnabled, validKnowledgeId } from "../../../lib/chat-knowledge";
import { answerChat } from "../../../lib/chat";
import { cancelTossOrder } from "../../../lib/toss-orders";
import { uploadProductImage } from "../../../lib/product-image.mjs";

import { parsePageForm, parseProductForm, photoLimit } from "./product-fields";

export type Result = { message: string; ok?: boolean };
type Mutation = (data: FormData) => Promise<unknown>;

function field(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function run(data: FormData, mutate: Mutation): Promise<Result> {
  if (!await hasAdminSession()) return { message: "관리자 로그인이 필요합니다." };
  if (!databaseConfigured()) return { message: "DATABASE_URL을 설정해 주세요." };
  try {
    await mutate(data);
  } catch (error) {
    return { message: shopErrorMessage(error, "변경 내용을 저장하지 못했습니다. 장부 연결을 확인해 주세요.") };
  }
  revalidatePath("/admin");
  return { ok: true, message: "저장했습니다." };
}

export async function login(_previous: Result, data: FormData): Promise<Result> {
  const password = data.get("password");
  const error = await createAdminSession(typeof password === "string" ? password : "");
  if (error) return { message: error };
  redirect("/admin");
}

export async function logout() {
  await endAdminSession();
  redirect("/admin");
}

export type ProductResult = Result & { errors?: Record<string, string> };

export async function uploadEditorPhoto(data: FormData) {
  if (!await hasAdminSession()) return { message: "관리자 로그인이 필요합니다." };
  if (!databaseConfigured()) return { message: "장부 연결을 확인해 주세요." };
  const file = data.get("photo");
  if (!(file instanceof File) || !file.size) return { message: "올릴 사진 파일을 선택해 주세요." };
  try {
    return { src: await uploadProductImage(Buffer.from(await file.arrayBuffer()), data.has("detail")) };
  } catch (error) {
    return { message: shopErrorMessage(error, "사진을 올리지 못했어요. 다시 시도해 주세요.") };
  }
}

export async function editProduct(data: FormData): Promise<ProductResult> {
  if (!await hasAdminSession()) return { message: "관리자 로그인이 필요합니다." };
  if (!databaseConfigured()) return { message: "장부 연결을 확인해 주세요." };

  const sources = data.getAll("photoSrc");
  const descriptions = data.getAll("photoAlt");
  if (sources.length > photoLimit || sources.length !== descriptions.length) {
    return { message: "", errors: { photos: `사진은 최대 ${photoLimit}장까지 추가할 수 있어요.` } };
  }
  const photos = sources.map((src, index) => ({
    src: typeof src === "string" ? src.trim() : "",
    alt: typeof descriptions[index] === "string" ? descriptions[index].trim() : "",
  }));
  const { product, errors } = parseProductForm(data, photos);
  if (Object.keys(errors).length) return { message: "", errors };
  const detailSources = data.getAll("detailSrc");
  const detailAlts = data.getAll("detailAlt");
  if (detailSources.length > 60 || detailSources.length !== detailAlts.length) return { message: "상세 이미지는 최대 60장까지 추가할 수 있어요." };
  const detailImages = detailSources.map((src, index) => ({ src: String(src), alt: String(detailAlts[index]) }));
  const specs = field(data, "specs").split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const separator = line.indexOf("|");
    return separator < 0 ? { label: line, value: "" } : { label: line.slice(0, separator), value: line.slice(separator + 1) };
  });
  const detail = {
    intro: field(data, "intro"), category: field(data, "category"), specs, detailImages,
    points: [1, 2, 3].map((index) => field(data, `point${index}`)).filter(Boolean),
    page: parsePageForm(data),
  };
  const originalSlug = field(data, "originalSlug");
  try {
    const saved = productFields(product);
    await saveProduct(saved, originalSlug, photos.map((photo) => ({ ...photo, alt: photo.alt || saved.name })), detail);
  } catch (error) {
    const message = shopErrorMessage(error, "상품을 저장하지 못했어요. 장부 연결을 확인해 주세요.");
    if ((error as { constraint?: string } | null)?.constraint === "products_slug_key") return { message: "", errors: { slug: message } };
    if (message === "배송 전 주문에 포함된 옵션은 삭제할 수 없습니다.") return { message: "", errors: { options: message } };
    return { message };
  }
  revalidatePath("/admin");
  redirect(`/admin?tab=products&edit=${encodeURIComponent(product.slug)}&saved=1`);
}

export async function changeVisibility(_previous: Result, data: FormData) {
  return run(data, () => setVisibility(field(data, "slug"), field(data, "visible") === "true"));
}

export async function publishProduct(_previous: Result, data: FormData) {
  return run(data, () => publishReviewedProduct(field(data, "slug")));
}

export async function removeProduct(_previous: Result, data: FormData) {
  return run(data, () => {
    if (!data.has("confirm")) throw new ShopError("상품 삭제를 확인해 주세요.");
    return deleteProduct(field(data, "slug"));
  });
}

export async function changeStock(_previous: Result, data: FormData) {
  return run(data, () => setStock(field(data, "slug"), field(data, "optionId"), field(data, "stock")));
}

export async function changeOrder(_previous: Result, data: FormData) {
  return run(data, () => {
    const status = field(data, "status");
    if (["refunded", "cancelled"].includes(status) && !data.has("confirm")) {
      throw new ShopError("주문 취소 또는 환불 기록을 확인해 주세요.");
    }
    return updateOrder(field(data, "number"), {
      status, carrier: field(data, "carrier"), tracking: field(data, "tracking"),
    });
  });
}

export async function cancelOrderPayment(_previous: Result, data: FormData) {
  return run(data, () => {
    if (field(data, "confirm") !== "yes") throw new ShopError("결제 취소를 확인해 주세요.");
    return cancelTossOrder(field(data, "number"));
  });
}

export async function changeInquiry(_previous: Result, data: FormData) {
  return run(data, () => answerInquiry(field(data, "id"), field(data, "reply"), field(data, "status")));
}

export async function changeKnowledge(_previous: Result, data: FormData) {
  const result = await run(data, () => saveKnowledgeCard({
    id: field(data, "id"),
    inquiryId: field(data, "inquiryId"),
    missedKey: field(data, "missedKey"),
    aliasesText: field(data, "aliases"),
    question: field(data, "question"),
    answer: field(data, "answer"),
    enabled: data.has("enabled"),
  }));
  if (!result.ok) return result;
  redirect("/admin?tab=knowledge&saved=1");
}

export async function editPost(_previous: Result, data: FormData): Promise<Result> {
  const id = field(data, "id");
  const status = field(data, "status");
  const slug = field(data, "slug");
  const result = await run(data, () => savePost({
    slug,
    title: field(data, "title"),
    description: field(data, "description"),
    body: field(data, "body"),
    category: field(data, "category"),
    cover_src: field(data, "cover_src"),
    cover_alt: field(data, "cover_alt"),
    pull_quote: field(data, "pull_quote"),
    product_slug: field(data, "product_slug"),
    faq: [0, 1, 2].map((index) => ({
      question: field(data, `question${index}`),
      answer: field(data, `answer${index}`),
    })),
  }, { id, status }));
  if (!result.ok) return result;
  redirect(`/admin?tab=blog&edit=${encodeURIComponent(slug)}&saved=1`);
}

export async function toggleKnowledge(_previous: Result, data: FormData) {
  return run(data, () => setKnowledgeEnabled(field(data, "id"), field(data, "enabled") === "yes"));
}

export async function removeKnowledge(_previous: Result, data: FormData) {
  return run(data, async () => {
    if (field(data, "confirm") !== "yes") throw new ShopError("카드를 삭제할지 확인해 주세요.");
    await deleteKnowledgeCard(field(data, "id"));
  });
}

export async function changeChatTest(_previous: Result, data: FormData) {
  return run(data, async () => {
    const operation = field(data, "operation");
    const id = field(data, "id");
    const db = database();
    if (id && !validKnowledgeId(id)) throw new ShopError("시험 문제를 확인해 주세요.");
    if (operation === "grade") {
      const grade = field(data, "correct");
      if (!id || !["yes", "no"].includes(grade)) throw new ShopError("맞음 또는 틀림을 선택해 주세요.");
      const result = await db.query(
        "UPDATE chat_test_questions SET correct = $2 WHERE id = $1 AND tested_at::text = $3",
        [id, grade === "yes", field(data, "testedAt")],
      );
      if (!result.rowCount) throw new ShopError("답이 바뀌었습니다. 화면을 새로고침한 뒤 채점해 주세요.");
      return;
    }
    if (operation === "delete") {
      if (!id || field(data, "confirm") !== "yes") throw new ShopError("시험 문제 삭제를 확인해 주세요.");
      await db.query("DELETE FROM chat_test_questions WHERE id = $1", [id]);
      return;
    }
    const question = field(data, "question");
    const expected = field(data, "expected");
    if (!question || !expected || question.length > 500 || expected.length > 500) throw new ShopError("질문과 기대 답을 각각 500자 이내로 적어 주세요.");
    if (id) {
      await db.query(
        `UPDATE chat_test_questions SET question = $2, expected = $3, last_answer = NULL,
         last_card = NULL, tested_at = NULL, correct = NULL WHERE id = $1`, [id, question, expected],
      );
    } else {
      await db.query("INSERT INTO chat_test_questions (question, expected) VALUES ($1, $2)", [question, expected]);
    }
  });
}

export async function askChatTest(id: string): Promise<Result> {
  return run(new FormData(), async () => {
    if (!validKnowledgeId(id)) throw new ShopError("시험 문제를 확인해 주세요.");
    const db = database();
    const { rows } = await db.query("SELECT question, expected FROM chat_test_questions WHERE id = $1", [id]);
    const test = rows[0];
    if (!test) throw new ShopError("시험 문제를 찾을 수 없습니다.");
    const result = await answerChat(test.question, "", false);
    const saved = await db.query(
      `UPDATE chat_test_questions SET last_answer = $2, last_card = $3, tested_at = clock_timestamp(), correct = NULL
       WHERE id = $1 AND question = $4 AND expected = $5`,
      [id, result.text, result.usedCard ?? null, test.question, test.expected],
    );
    if (!saved.rowCount) throw new ShopError("시험 문제가 바뀌었습니다. 다시 물어봐 주세요.");
  });
}
