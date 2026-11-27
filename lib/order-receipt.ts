import "server-only";
import { database } from "./db.mjs";
import { paymentLabels, shippingLabels } from "./ledger.mjs";
import type { OrderSummary } from "./types";

type Row = {
  number: string;
  amount: string;
  items: { name?: string; option?: string; quantity: number; unitPrice?: number }[];
  customer_name: string;
  payment_status: keyof typeof paymentLabels;
  shipping_status: keyof typeof shippingLabels;
  carrier: string;
  tracking_number: string;
  toss_method: string | null;
  created_at: Date;
  paid_at: Date | null;
};

const columns = `number, amount, items, customer_name, payment_status, shipping_status, carrier, tracking_number,
  toss_method, created_at, paid_at`;

const seoulTime = (date: Date | null) => date ? new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
}).format(date) : "";

/** 이름은 첫 글자만 남기고 가린다(주문번호만 아는 사람에게 개인정보가 보이지 않게). */
const maskName = (name: string) => {
  const chars = [...name.trim()];
  return chars.length <= 1 ? "*" : chars[0] + "*".repeat(Math.min(chars.length - 1, 3));
};

function summary(row: Row): OrderSummary {
  return {
    number: row.number,
    amount: Number(row.amount),
    lines: row.items.map((item) => ({
      name: item.name ?? "상품",
      option: item.option ?? "",
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice ?? 0),
    })),
    buyer: maskName(row.customer_name),
    payment: paymentLabels[row.payment_status] ?? row.payment_status,
    shipping: shippingLabels[row.shipping_status] ?? row.shipping_status,
    method: row.toss_method ?? "",
    orderedAt: seoulTime(row.created_at),
    paidAt: seoulTime(row.paid_at),
    carrier: row.carrier,
    trackingNumber: row.tracking_number,
  };
}

/** 결제완료 화면용: 주문번호 + 결제 때 받은 비밀 토큰이 맞을 때만. */
export async function receiptByToken(orderId: string, token: string) {
  const { rows }: { rows: Row[] } = await database().query(
    `SELECT ${columns} FROM orders WHERE number = $1 AND request_id = $2`, [orderId, token],
  );
  return rows[0] ? summary(rows[0]) : undefined;
}

/** 주문 조회용: 주문번호 + 연락처 뒤 4자리. */
export async function receiptByPhone(number: string, phoneLast4: string) {
  const { rows }: { rows: Row[] } = await database().query(
    `SELECT ${columns} FROM orders WHERE number = $1 AND right(regexp_replace(phone, '[^0-9]', '', 'g'), 4) = $2`,
    [number, phoneLast4],
  );
  return rows[0] ? summary(rows[0]) : undefined;
}

export async function chatOrderStatus(number: string, phoneLast4: string) {
  const { rows }: { rows: Pick<Row, "payment_status" | "shipping_status" | "tracking_number">[] } =
    await database().query(
      `SELECT payment_status, shipping_status, tracking_number FROM orders
       WHERE number = $1 AND right(regexp_replace(phone, '[^0-9]', '', 'g'), 4) = $2`,
      [number, phoneLast4],
    );
  const row = rows[0];
  if (!row) return;
  return {
    payment: paymentLabels[row.payment_status],
    shipping: shippingLabels[row.shipping_status],
    trackingNumber: row.tracking_number,
  };
}
