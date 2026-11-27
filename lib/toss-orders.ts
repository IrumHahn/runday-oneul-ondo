import "server-only";
import type { PoolClient } from "pg";
import { database, ShopError, transaction } from "./db.mjs";
import { heldStock, restoreStock, stockMessage } from "./ledger.mjs";
import { TossApiError, tossRequest, type TossPayment } from "./toss";

export const orderIdPattern = /^BB-[0-9A-F]{20}$/;
export const orderTokenPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const paymentKeyPattern = /^[a-zA-Z0-9_=-]{1,200}$/;
type Db = Pick<PoolClient, "query">;
type Reference = { orderId: string; token: string };
type Approval = Reference & { paymentKey: string; amount: string };
type Line = { productId: string; optionId: string; slug: string; quantity: number };
type TossOrder = {
  number: string;
  amount: string;
  items: Line[];
  payment_status: "pending" | "paid" | "failed" | "cancelled" | "refunded";
  shipping_status: string;
  toss_profile: string;
  toss_payment_key: string | null;
};

export async function tossOrder({ orderId, token }: Reference, db: Db = database(), lock = false) {
  if (!orderIdPattern.test(orderId) || !orderTokenPattern.test(token)) return undefined;
  return (await db.query<TossOrder>(
    `SELECT number, amount, items, payment_status, shipping_status, toss_profile, toss_payment_key
     FROM orders WHERE number = $1 AND request_id = $2 AND toss_profile IS NOT NULL ${lock ? "FOR UPDATE" : ""}`,
    [orderId, token],
  )).rows[0];
}

type ProductStock = { id: string; options: { id: string; stock: number }[]; deleted_at: Date | null; visible: boolean };

async function lockProducts(db: Db, items: Line[]) {
  return (await db.query<ProductStock>(
    "SELECT id, options, deleted_at, visible FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE",
    [items.map(({ productId }) => productId)],
  )).rows;
}

async function reserveApproval(input: Approval) {
  return transaction(async (db: Db) => {
    const order = await tossOrder(input, db, true);
    if (!order || order.amount !== input.amount) return "invalid";
    if (order.toss_payment_key && order.toss_payment_key !== input.paymentKey) return "invalid";
    if (order.payment_status !== "pending") return order.payment_status;
    if (order.toss_payment_key) return "reserved";

    const products = await lockProducts(db, order.items);
    const held = await heldStock(db, products.map(({ id }) => id));
    const available = order.items.every((line) => {
      const product = products.find(({ id }) => id === line.productId);
      const stock = product?.options.find(({ id }) => id === line.optionId)?.stock ?? 0;
      const reserved = held.get(JSON.stringify([line.productId, line.optionId])) ?? 0;
      return product?.visible && !product.deleted_at && stock - reserved >= line.quantity;
    });
    if (!available) {
      await db.query("UPDATE orders SET payment_status = 'failed' WHERE number = $1", [order.number]);
      return "stock";
    }

    await db.query("UPDATE orders SET toss_payment_key = $2 WHERE number = $1", [order.number, input.paymentKey]);
    return "reserved";
  });
}

function matches(payment: TossPayment, order: TossOrder) {
  return payment.paymentKey === order.toss_payment_key && payment.orderId === order.number
    && String(payment.totalAmount) === order.amount;
}

const paymentPath = (key: string) => "/" + encodeURIComponent(key);

export async function confirmTossOrder(input: Approval) {
  if (!paymentKeyPattern.test(input.paymentKey) || !/^[1-9]\d{0,15}$/.test(input.amount)
      || !Number.isSafeInteger(Number(input.amount))) return "invalid";
  const reservation = await reserveApproval(input);
  if (reservation !== "reserved") return reservation;

  return transaction(async (db: Db) => {
    const order = await tossOrder(input, db, true);
    if (!order || order.toss_payment_key !== input.paymentKey) return "invalid";
    if (order.payment_status !== "pending") return order.payment_status;

    let payment: TossPayment;
    try {
      payment = await tossRequest("/confirm", order.toss_profile, {
        paymentKey: input.paymentKey, orderId: order.number, amount: Number(order.amount),
      }, `confirm-${order.number}`);
    } catch (error) {
      // The provider may have approved before a response or local commit was lost.
      try {
        payment = await tossRequest(paymentPath(input.paymentKey), order.toss_profile);
      } catch (lookupError) {
        if (!(lookupError instanceof TossApiError && lookupError.code === "NOT_FOUND_PAYMENT")) throw lookupError;
        if (!(error instanceof TossApiError) || error.status >= 500 || error.status === 429) throw error;
        await db.query("UPDATE orders SET payment_status = 'failed' WHERE number = $1", [order.number]);
        return "failed";
      }
      if (error instanceof TossApiError && error.status === 400
          && !["ALREADY_PROCESSED_PAYMENT", "ALREADY_PROCESSING_REQUEST", "PROVIDER_ERROR"].includes(error.code)
          && ["READY", "IN_PROGRESS"].includes(payment.status) && matches(payment, order)) {
        await db.query("UPDATE orders SET payment_status = 'failed' WHERE number = $1", [order.number]);
        return "failed";
      }
    }

    if (!matches(payment, order)) {
      await db.query("UPDATE orders SET payment_status = 'failed', toss_payment_key = NULL WHERE number = $1", [order.number]);
      return "failed";
    }
    if (["ABORTED", "EXPIRED", "CANCELED"].includes(payment.status)) {
      await db.query("UPDATE orders SET payment_status = 'failed' WHERE number = $1", [order.number]);
      return "failed";
    }
    if (payment.status !== "DONE" || !payment.approvedAt) return "checking";

    const products = await lockProducts(db, order.items);
    for (const product of products) {
      const options = product.options.map((option) => ({
        ...option,
        stock: option.stock - (order.items.find((line) => line.productId === product.id && line.optionId === option.id)?.quantity ?? 0),
      }));
      await db.query("UPDATE products SET options = $1 WHERE id = $2", [JSON.stringify(options), product.id]);
    }
    await db.query(`UPDATE orders SET payment_status = 'paid', paid_at = $2, toss_approved_at = $2, toss_method = $3
      WHERE number = $1`, [order.number, payment.approvedAt, payment.method]);
    return "paid";
  });
}

export async function failTossOrder(input: Reference) {
  await database().query(`UPDATE orders SET payment_status = 'failed'
    WHERE number = $1 AND request_id = $2 AND toss_profile IS NOT NULL
      AND payment_status = 'pending' AND toss_payment_key IS NULL`, [input.orderId, input.token]);
}

export async function cancelTossOrder(number: string) {
  return transaction(async (db: Db) => {
    const order = (await db.query<TossOrder>(
      "SELECT * FROM orders WHERE number = $1 AND toss_profile IS NOT NULL FOR UPDATE", [number],
    )).rows[0];
    if (order && ["cancelled", "refunded"].includes(order.payment_status)) return;
    if (!order?.toss_payment_key || order.payment_status !== "paid") throw new ShopError("취소할 수 있는 결제완료 주문을 찾지 못했습니다.");

    const path = paymentPath(order.toss_payment_key);
    let payment: TossPayment;
    try {
      payment = await tossRequest(path + "/cancel", order.toss_profile, { cancelReason: "관리자 결제 취소" }, `cancel-${order.number}`);
    } catch {
      payment = await tossRequest(path, order.toss_profile);
    }
    if (!matches(payment, order) || payment.status !== "CANCELED") {
      throw new ShopError("토스에서 전체 결제 취소를 확인하지 못했습니다. 결제 상태를 확인해 주세요.");
    }

    const dispatched = ["shipped", "delivered"].includes(order.shipping_status);
    if (!dispatched) await restoreStock(db, order.items);
    await db.query("UPDATE orders SET payment_status = $2, shipping_status = $3 WHERE number = $1",
      [number, dispatched ? "refunded" : "cancelled", dispatched ? order.shipping_status : "cancelled"]);
  });
}

export function failReason(code: string) {
  if (["PAY_PROCESS_CANCELED", "USER_CANCEL"].includes(code)) return "구매자가 결제를 취소했습니다.";
  if (code === "PAY_PROCESS_ABORTED") return "결제 인증이 중단되었습니다. 결제수단을 확인해 주세요.";
  if (code === "REJECT_CARD_COMPANY") return "카드사에서 결제를 거절했습니다. 카드사 또는 다른 결제수단을 확인해 주세요.";
  if (code === "stock") return stockMessage;
  if (/^[A-Z_]{1,50}$/.test(code)) return `토스 결제 오류(${code})가 발생했습니다. 주문서에서 다시 시도해 주세요.`;
  return "결제를 완료하지 못했습니다. 주문서에서 다시 시도해 주세요.";
}
