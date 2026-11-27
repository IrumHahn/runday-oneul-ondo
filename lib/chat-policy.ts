import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chatTopics, type ChatCopy } from "./chat-types";

const markdown = readFileSync(join(process.cwd(), "brand.md"), "utf8");
const section = (heading: string) => markdown.split(`## ${heading}\n`)[1]?.split(/^## /m)[0] ?? "";

export const chatTone = section("말투 규칙").trim();
const policy = Object.fromEntries(Array.from(
  section("배송·교환·환불 정책").matchAll(/^\| ([^|]+?) \| ([^|]+?) \|$/gm),
  ([, label, answer]) => [label, answer],
));

const questions = [
  ["delivery", "배송 얼마나 걸려요?", "배송 기간"],
  ["fee", "배송비가 얼마예요?", "배송비"],
  ["return", "변심으로 반품할 수 있나요?", "단순 변심 반품"],
  ["wrong", "다른 상품이 왔을 때 반품 기준은요?", "오배송·설명과 다른 상품 등"],
  ["refund", "반품한 뒤 환불은 언제 되나요?", "환불 처리"],
  ["exchange", "교환 가능 여부는 어떻게 확인하나요?", "교환"],
  ["returnLimits", "반품이 제한되는 경우는 무엇인가요?", "단순 변심 반품 제한"],
] as const;

export const chatPolicies = questions.flatMap(([id, question, label]) =>
  policy[label] ? [{ id, question, answer: policy[label] }] : [],
);
const facts = section("내 상품만의 사실 5개");
export const chatFacts = Array.from(facts.matchAll(/^([1-5])\. (.+)$/gm), ([, number, answer]) => ({
  id: `fact_${number}`,
  answer: answer.replace(/\*\*/g, ""),
}));

const copy = Object.fromEntries(Array.from(
  section("AI 상담원").matchAll(/^- ([^:\n]+): (.+)$/gm),
  ([, label, value]) => [label, value.trim()],
));

export const chatCopy: ChatCopy = {
  name: copy["이름"],
  intro: copy["소개"],
  greeting: copy["첫 인사"],
  handoff: copy["문의 연결"],
  quick: {
    [chatTopics[0]]: copy[chatTopics[0]],
    [chatTopics[1]]: copy[chatTopics[1]],
    [chatTopics[2]]: copy[chatTopics[2]],
    [chatTopics[3]]: copy[chatTopics[3]],
  },
};

export const chatPersonality = `${copy["이름"]} · ${copy["성격"]} · ${copy["말투"]}`;

export function chatLine(label: string, values: Record<string, string> = {}) {
  return copy[label].replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

