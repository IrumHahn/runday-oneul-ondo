import { NextRequest, NextResponse } from "next/server";
import { databaseConfigured } from "../../../../../lib/db.mjs";
import { confirmTossOrder, failTossOrder, orderIdPattern, orderTokenPattern, tossOrder } from "../../../../../lib/toss-orders";

export async function GET(request: NextRequest, context: RouteContext<"/api/checkout/toss/[outcome]">) {
  const { outcome } = await context.params;
  const query = request.nextUrl.searchParams;
  const orderId = query.get("order") ?? "";
  const token = query.get("token") ?? "";
  const returnedId = query.get("orderId");
  const result = new URL("/checkout/result", request.url);
  if (!["success", "fail", "retry"].includes(outcome) || !databaseConfigured()
      || !orderIdPattern.test(orderId) || !orderTokenPattern.test(token)
      || (outcome === "success" ? returnedId !== orderId : returnedId !== null && returnedId !== orderId)) {
    return NextResponse.redirect(result);
  }
  result.searchParams.set("order", orderId);
  result.searchParams.set("token", token);
  const input = { orderId, token };
  try {
    if (outcome === "fail") {
      await failTossOrder(input);
      const code = query.get("code") ?? "";
      if (/^[A-Z_]{1,50}$/.test(code)) result.searchParams.set("reason", code);
    } else {
      const prior = outcome === "retry" ? await tossOrder(input) : undefined;
      const paymentKey = outcome === "retry" ? prior?.toss_payment_key ?? "" : query.get("paymentKey") ?? "";
      const amount = outcome === "retry" ? prior?.amount ?? "" : query.get("amount") ?? "";
      const status = await confirmTossOrder({ ...input, paymentKey, amount });
      if (status === "stock") result.searchParams.set("reason", "stock");
      if (status === "invalid") {
        result.search = "?invalid=1";
      }
    }
  } catch {
    // Preserve the original callback only if the authorization could not yet be recorded.
    const recorded = outcome === "success" ? await tossOrder(input).catch(() => undefined) : undefined;
    if (outcome === "success" && !recorded?.toss_payment_key) return new NextResponse(
      "결제 상태를 확인하는 중입니다. 잠시 후 이 페이지를 새로고침해 주세요.",
      { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
    );
  }
  const response = NextResponse.redirect(result);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
