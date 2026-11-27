"use server";

import { databaseConfigured } from "./db.mjs";
import { parseCart } from "./cart-lines";
import { lookupOrder, saveInquiry, saveOrder } from "./shop";
import type { ActionState } from "./types";

function field(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function submitOrder(_: ActionState, data: FormData): Promise<ActionState> {
  const name = field(data, "name");
  const phone = field(data, "phone").replace(/[\s-]/g, "");
  const address = field(data, "address");
  const items = parseCart(field(data, "items"));

  const requestId = field(data, "requestId");

  if (!items.length || items.length > 100) return { message: "장바구니에 상품을 담아 주세요." };
  if (!name || name.length > 60 || !/^\d{8,15}$/.test(phone) || !address || address.length > 240) {
    return { message: "이름, 연락처, 배송 주소를 확인해 주세요." };
  }
  if (databaseConfigured() && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(requestId)) {
    return { message: "주문서를 새로고침한 뒤 다시 시도해 주세요." };
  }
  return saveOrder({ requestId, name, phone, address, items });
}

export async function submitLookup(_: ActionState, data: FormData): Promise<ActionState> {
  const number = field(data, "orderNumber");
  const phoneLast4 = field(data, "phoneLast4");
  if (!number || !/^\d{4}$/.test(phoneLast4)) {
    return { message: "주문번호와 연락처 뒤 4자리를 확인해 주세요." };
  }
  return lookupOrder({ number, phoneLast4 });
}

export async function submitInquiry(_: ActionState, data: FormData): Promise<ActionState> {
  const name = field(data, "name");
  const phone = field(data, "phone").replace(/[\s-]/g, "");
  const message = field(data, "message");
  if (!name || name.length > 60 || !/^\d{8,15}$/.test(phone) || !message || message.length > 2000) {
    return { message: "이름, 연락처, 문의 내용을 확인해 주세요." };
  }
  return saveInquiry({ name, phone, message });
}
