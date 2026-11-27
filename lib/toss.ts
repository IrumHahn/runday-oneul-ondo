import "server-only";
import { createHash } from "node:crypto";
import { ShopError } from "./db.mjs";

const docs = {
  clientKey: "test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm",
  secretKey: "test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6",
};

function profile(clientKey: string) {
  return createHash("sha256").update(clientKey).digest("hex");
}

function selectedPair() {
  // Read both variables at runtime on the server, including the public one.
  const env = process.env;
  const clientKey = env["NEXT_PUBLIC_TOSS_CLIENT_KEY"]?.trim();
  const secretKey = env.TOSS_SECRET_KEY?.trim();
  if (!clientKey || !secretKey) return docs;
  if (clientKey === docs.clientKey || secretKey === docs.secretKey) return docs;
  return { clientKey, secretKey };
}

export function tossCheckout() {
  const { clientKey } = selectedPair();
  const testLabel = !clientKey.startsWith("test_") ? null
    : clientKey === docs.clientKey ? "테스트 결제 모드 · 문서용 연습 열쇠" : "테스트 결제 모드 · 내 연습 열쇠";
  return { clientKey, testLabel, profile: profile(clientKey) };
}

export type TossPayment = {
  paymentKey: string;
  orderId: string;
  totalAmount: number;
  status: string;
  method: string | null;
  approvedAt: string | null;
};

export class TossApiError extends Error {
  constructor(public readonly status: number, public readonly code: string) {
    super("토스페이먼츠 응답 오류");
  }
}

export async function tossRequest(path: string, keyProfile: string, body?: object, idempotencyKey?: string) {
  const pair = keyProfile === profile(docs.clientKey) ? docs : selectedPair();
  if (profile(pair.clientKey) !== keyProfile) throw new ShopError("주문에 사용한 결제 연동 설정을 확인해 주세요.");
  const headers: Record<string, string> = {
    Authorization: "Basic " + Buffer.from(pair.secretKey + ":").toString("base64"),
  };
  if (body) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch("https://api.tosspayments.com/v1/payments" + path, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json();
  if (!response.ok) throw new TossApiError(response.status, data.code);
  return data as TossPayment;
}
