import "server-only";
import type { Pool, PoolClient } from "pg";
import { database, databaseConfigured, ShopError, transaction } from "./db.mjs";
import { anonymizeChatText, generalizeInquiry } from "./chat-privacy";

const knowledgeDb = (): Pool => database();

export type KnowledgeCard = {
  id: string;
  question: string;
  answer: string;
  aliases: string[];
  source: "direct" | "inquiry" | "draft" | "unanswered";
  enabled: boolean;
};

export type ChatTestQuestion = {
  id: string;
  question: string;
  expected: string;
  last_answer: string | null;
  last_card: string | null;
  tested_at: Date | null;
  correct: boolean | null;
};

export const knowledgeQuestionLimit = 500;
export const knowledgeAnswerLimit = 500;
export const knowledgeCardLimit = 300;
export const knowledgeAliasLimit = 1500;
export const validKnowledgeId = (id: string) => /^[1-9]\d{0,17}$/.test(id);

export function questionKey(question: string) {
  return question.normalize("NFKC").toLowerCase().replace(/\s+/g, "").replace(/[?.!]+$/, "");
}

function terms(text: string) {
  return new Set((text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((word) => word.replace(/^(?=.{4,})(?:안녕하세요|궁금한데요)$/, "")
      .replace(/(?<=.)(?:입니다|인가요|이었나요|이에요|이예요|예요|이죠|입니까|이세요)$/, "")
      .replace(/(?<=.{2})(?:에서는|으로는|에게는|에서|에게|까지|부터|으로|처럼|보다|만|은|는|이|가|을|를|도|와|과|에|로|요)$/, ""))
    .filter(Boolean));
}

type Match = { id: string; question: string; answer: string; strong: boolean };

export async function relatedKnowledgeQuestions(question: string): Promise<Match[]> {
  if (!databaseConfigured()) return [];
  const query = terms(question);
  const key = questionKey(question);
  if (!query.size) return [];
  const { rows } = await knowledgeDb().query<KnowledgeCard>(
    "SELECT id, question, answer, aliases FROM knowledge WHERE enabled AND source <> 'draft' ORDER BY id",
  );
  return rows.flatMap((card) => {
    let score = 0;
    let strong = false;
    for (const phrase of [card.question, ...card.aliases]) {
      if (key === questionKey(phrase)) {
        score = 2;
        strong = true;
        break;
      }
      const words = terms(phrase);
      const shared = [...words].filter((word) => query.has(word)).length;
      if (shared < 2) continue;
      const similarity = shared / Math.sqrt(query.size * words.size);
      if (similarity < 0.5) continue;
      score = Math.max(score, similarity);
      strong ||= shared === query.size && shared === words.size;
    }
    return score ? [{ id: `knowledge_${card.id}`, question: card.question, answer: card.answer, strong, score }] : [];
  }).sort((a, b) => b.score - a.score).slice(0, 3);
}

export async function recordUnansweredQuestion(question: string) {
  if (!databaseConfigured()) return;
  const redacted = anonymizeChatText(question).slice(0, knowledgeQuestionLimit);
  const key = questionKey(redacted);
  if (!/[\p{L}]/u.test(key)) return;
  await knowledgeDb().query(
    `INSERT INTO unanswered_chat_questions (question_key, question)
     VALUES ($1, $2)
     ON CONFLICT (question_key) DO UPDATE SET
       occurrences = unanswered_chat_questions.occurrences + 1, last_asked_at = now()`,
    [key, redacted],
  );
}

export async function adminKnowledgeCards() {
  return (await knowledgeDb().query<KnowledgeCard>(
    "SELECT id, question, answer, aliases, source, enabled FROM knowledge ORDER BY updated_at DESC, id DESC",
  )).rows;
}

export async function adminKnowledgeCounts() {
  const { rows } = await knowledgeDb().query<{ enabled: string; total: string; unanswered: string }>(
    `SELECT count(*) FILTER (WHERE enabled) AS enabled, count(*) AS total,
       (SELECT count(*) FROM unanswered_chat_questions) AS unanswered FROM knowledge`,
  );
  return rows[0];
}

export async function adminUnansweredQuestions(page: number, perPage: number) {
  return (await knowledgeDb().query<{ reference: string; question: string; occurrences: string; last_asked_at: Date }>(
    "SELECT md5(question_key) AS reference, question, occurrences, last_asked_at FROM unanswered_chat_questions ORDER BY last_asked_at DESC, question_key LIMIT $1 OFFSET $2",
    [perPage + 1, (page - 1) * perPage],
  )).rows.map((entry) => ({ ...entry, question: anonymizeChatText(entry.question) }));
}

export async function unansweredForKnowledge(key: string) {
  if (!/^[a-f0-9]{32}$/.test(key)) return "";
  const { rows } = await knowledgeDb().query<{ question: string }>(
    "SELECT question FROM unanswered_chat_questions WHERE md5(question_key) = $1", [key],
  );
  return anonymizeChatText(rows[0]?.question ?? "");
}

async function inquiryIdentity(id: string) {
  if (!validKnowledgeId(id)) return null;
  const { rows } = await knowledgeDb().query<{
    message: string; reply: string; customer_name: string; phone: string; card_id: string | null;
  }>(
    `SELECT i.message, i.reply, i.customer_name, i.phone, k.id AS card_id
     FROM inquiries i LEFT JOIN knowledge k ON k.inquiry_id = i.id
     WHERE i.id = $1 AND btrim(i.reply) <> ''`, [id],
  );
  return rows[0] ?? null;
}

export async function inquiryForKnowledge(id: string) {
  const entry = await inquiryIdentity(id);
  if (!entry) return null;
  const question = generalizeInquiry(entry.message, entry.customer_name, entry.phone);
  return {
    question: question ? `${question}?` : "",
    answer: anonymizeChatText(entry.reply, entry.customer_name, entry.phone),
    card_id: entry.card_id,
  };
}

export async function saveKnowledgeCard({ id, inquiryId, missedKey, question, answer, aliasesText, enabled }: {
  id: string; inquiryId: string; missedKey: string; question: string; answer: string; aliasesText: string; enabled: boolean;
}) {
  if ([id, inquiryId].some((value) => value && !validKnowledgeId(value)) || [id, inquiryId, missedKey].filter(Boolean).length > 1) {
    throw new ShopError("저장할 카드를 확인해 주세요.");
  }
  if (aliasesText.length > knowledgeAliasLimit) throw new ShopError("비슷한 말을 전체 1,500자 이내로 적어 주세요.");
  let aliases = aliasesText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
  const db = knowledgeDb();
  if (id || inquiryId || missedKey) {
    const existing = id ? (await db.query<{ source: KnowledgeCard["source"]; inquiry_id: string | null }>(
      "SELECT source, inquiry_id FROM knowledge WHERE id = $1", [id],
    )).rows[0] : undefined;
    const fromInquiry = inquiryId || existing?.inquiry_id;
    const entry = fromInquiry ? await inquiryIdentity(fromInquiry) : null;
    if (inquiryId && !entry) throw new ShopError("문의함에서 답변을 먼저 저장해 주세요.");
    if (missedKey && !await unansweredForKnowledge(missedKey)) throw new ShopError("기록된 질문을 찾을 수 없습니다.");
    if (entry || fromInquiry || missedKey || existing?.source === "unanswered") {
      const clean = (value: string) => anonymizeChatText(value, entry?.customer_name, entry?.phone);
      question = clean(question);
      answer = clean(answer);
      aliases = aliases.map(clean).filter(Boolean);
    }
  }
  const key = questionKey(question);
  if (!/[\p{L}\p{N}]/u.test(key) || question.length > knowledgeQuestionLimit) throw new ShopError("질문을 500자 이내로 적어 주세요.");
  if (!answer || answer.length > knowledgeAnswerLimit) throw new ShopError("답을 500자 이내로 적어 주세요.");
  const fields = [question, key, answer, enabled, [...new Set(aliases)]];
  try {
    if (id) {
      const result = await db.query(
        `UPDATE knowledge SET question = $1, question_key = $2, answer = $3, enabled = $4, aliases = $5,
           source = CASE WHEN $4 AND source = 'draft' THEN 'direct' ELSE source END, updated_at = now()
         WHERE id = $6`, [...fields, id],
      );
      if (!result.rowCount) throw new ShopError("카드를 찾을 수 없습니다.");
      return;
    }
    await transaction(async (client: PoolClient) => {
      await client.query("SELECT pg_advisory_xact_lock(731426, 2)");
      const { rows } = await client.query("SELECT count(*) AS total FROM knowledge");
      if (Number(rows[0].total) >= knowledgeCardLimit) throw new ShopError("지식 카드는 최대 300장까지 저장할 수 있어요.");
      await client.query(
        "INSERT INTO knowledge (question, question_key, answer, enabled, aliases, source, inquiry_id) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [...fields, inquiryId ? "inquiry" : missedKey ? "unanswered" : "direct", inquiryId || null],
      );
    });
  } catch (error) {
    const constraint = (error as { constraint?: string } | null)?.constraint;
    if (constraint === "knowledge_question_key_key") throw new ShopError("같은 질문의 카드가 이미 있습니다.");
    if (constraint === "knowledge_inquiry_id_key") throw new ShopError("이미 이 문의로 만든 카드가 있습니다.");
    throw error;
  }
}

export async function setKnowledgeEnabled(id: string, enabled: boolean) {
  if (!validKnowledgeId(id)) throw new ShopError("카드를 확인해 주세요.");
  const result = await knowledgeDb().query(
    `UPDATE knowledge SET enabled = $2, updated_at = now(),
       source = CASE WHEN $2 AND source = 'draft' THEN 'direct' ELSE source END
     WHERE id = $1 AND (NOT $2 OR length(answer) <= $3)`, [id, enabled, knowledgeAnswerLimit],
  );
  if (!result.rowCount) throw new ShopError("카드를 찾을 수 없거나 답이 500자를 넘습니다.");
}

export async function deleteKnowledgeCard(id: string) {
  if (!validKnowledgeId(id)) throw new ShopError("카드를 확인해 주세요.");
  await knowledgeDb().query("DELETE FROM knowledge WHERE id = $1", [id]);
}
