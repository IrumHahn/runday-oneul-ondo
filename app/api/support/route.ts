import { recordUnansweredQuestion } from "../../../lib/chat-knowledge";
import { answerChat } from "../../../lib/chat";
import { chatLine } from "../../../lib/chat-policy";
import type { ChatReply } from "../../../lib/chat-types";
import { anonymizeChatText } from "../../../lib/chat-privacy";
import { databaseConfigured } from "../../../lib/db.mjs";
import { chatOrderStatus } from "../../../lib/order-receipt";
import { recordChatHandoff } from "../../../lib/ledger.mjs";
import { saveInquiry } from "../../../lib/shop";

export const runtime = "nodejs";

const windowMs = 15 * 60 * 1000;
const attempts = new Map<string, number>();
let resetAt = Date.now() + windowMs;

function allow(key: string, limit: number) {
  if (Date.now() >= resetAt) {
    attempts.clear();
    resetAt = Date.now() + windowMs;
  }
  const count = attempts.get(key) ?? 0;
  if (count >= limit || (count === 0 && attempts.size >= 10000)) return false;
  attempts.set(key, count + 1);
  return true;
}

function reply(data: ChatReply, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

const field = (value: unknown) => typeof value === "string" ? value.trim() : "";

const sessionOf = (value: unknown) => {
  const session = field(value);
  return /^[a-z0-9-]{16,64}$/i.test(session) ? session : "";
};

async function orderReply(number: string, phoneLast4: string, ip: string) {
  if (!/^BB-[0-9A-F]{20}$/.test(number) || !/^\d{4}$/.test(phoneLast4)) {
    return reply({ text: "주문번호와 연락처 뒤 4자리를 확인해 주세요." }, 400);
  }
  if (!allow(`order:${ip}`, 12) || !allow(`number:${number}`, 6)) {
    return reply({ text: "조회 요청이 많습니다. 잠시 뒤 다시 시도해 주세요." }, 429);
  }
  if (!databaseConfigured()) return reply({ text: "주문 조회 서비스 준비 중입니다." }, 503);
  try {
    const order = await chatOrderStatus(number, phoneLast4);
    if (!order) return reply({ text: "입력하신 정보로 주문을 찾을 수 없습니다." }, 404);
    return reply({ text: chatLine("주문 상태", { payment: order.payment, shipping: order.shipping }) });
  } catch {
    return reply({ text: "주문을 조회하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, 503);
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const originHost = origin && URL.canParse(origin) ? new URL(origin).host : null;
  if ((origin && originHost !== host) || request.headers.get("sec-fetch-site") === "cross-site") {
    return reply({ text: "요청을 확인해 주세요." }, 403);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ text: "요청을 확인해 주세요." }, 415);
  const reader = request.body?.getReader();
  if (!reader) return reply({ text: "요청을 확인해 주세요." }, 400);
  let payload: Record<string, unknown>;
  try {
    const decoder = new TextDecoder();
    let text = "";
    let size = 0;
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > 64000) {
        await reader.cancel();
        return reply({ text: "입력 내용이 너무 깁니다." }, 413);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    payload = JSON.parse(text + decoder.decode());
    if (!payload || typeof payload !== "object") return reply({ text: "요청을 확인해 주세요." }, 400);
  } catch {
    return reply({ text: "요청을 확인해 주세요." }, 400);
  }

  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "local";
  switch (payload.action) {
    case "ask": {
      const question = field(payload.question);
      if (!question || question.length > 500) return reply({ text: "질문을 500자 이내로 적어 주세요." }, 400);
      if (!allow(`ask:${ip}`, 30) || !allow("ask:global", 300)) {
        return reply({ text: "질문이 많이 들어오고 있어요. 잠시 뒤 다시 시도해 주세요." }, 429);
      }
      const slug = field(payload.slug);
      const answer = await answerChat(question, /^[a-z0-9-]{1,100}$/.test(slug) ? slug : "", payload.fitting === true);
      if (answer.next === "inquiry") {
        await recordUnansweredQuestion(question).catch(() => console.error("챗봇 질문을 장부에 기록하지 못했습니다."));
        // 손님이 연락처를 남기지 않아도 사장님이 볼 수 있게 대화를 CS 문의함에 바로 올린다.
        const session = sessionOf(payload.session);
        if (session && databaseConfigured() && allow(`handoff:${ip}`, 20)) {
          await recordChatHandoff({ session, message: anonymizeChatText(question) || "챗봇 상담", transcript: [] })
            .catch(() => console.error("챗봇 상담을 문의함에 올리지 못했습니다."));
        }
      }
      return reply({ text: answer.text, next: answer.next, product: answer.product });
    }
    case "feedback": {
      const question = field(payload.question);
      if (!question || question.length > 500) return reply({ text: "질문을 확인해 주세요." }, 400);
      if (!allow(`feedback:${ip}`, 15) || !allow("feedback:global", 150)) {
        return reply({ text: "잠시 뒤 다시 시도해 주세요." }, 429);
      }
      if (!databaseConfigured()) return reply({ text: "평가를 저장할 수 없습니다." }, 503);
      try {
        await recordUnansweredQuestion(question);
        return reply({ text: "질문을 전달했어요." });
      } catch {
        return reply({ text: "평가를 저장할 수 없습니다." }, 503);
      }
    }
    case "order": {
      const number = field(payload.orderNumber).replace(/\s+/g, "").toUpperCase();
      const phoneLast4 = field(payload.phoneLast4);
      return orderReply(number, phoneLast4, ip);
    }
    case "inquiry": {
      const name = field(payload.name);
      const phone = field(payload.phone).replace(/[\s-]/g, "");
      const message = field(payload.message);
      if (!name || name.length > 60 || !/^\d{8,15}$/.test(phone) || !message || message.length > 2000) {
        return reply({ text: "이름, 연락처, 문의 내용을 확인해 주세요." }, 400);
      }
      if (!allow(`inquiry:${ip}`, 5)) return reply({ text: "접수 요청이 많습니다. 잠시 뒤 다시 시도해 주세요." }, 429);
      const result = await saveInquiry({ name, phone, message, session: sessionOf(payload.session) }, "chatbot");
      if (result.message !== "문의를 접수했습니다.") return reply({ text: result.message }, 503);
      return reply({ text: chatLine("문의 접수") });
    }
    default:
      return reply({ text: "요청을 확인해 주세요." }, 400);
  }
}
