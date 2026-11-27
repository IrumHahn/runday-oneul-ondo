import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import seed from "../data/seed.json";
import { databaseConfigured, shopErrorMessage } from "./db.mjs";
import { createInquiry, createOrder, orderLines, publicProducts } from "./ledger.mjs";
import { tossCheckout } from "./toss";
import { receiptByPhone } from "./order-receipt";
import type { ActionState, InquiryInput, OrderInput, Product } from "./types";

const products: Product[] = seed;

export async function listProducts(): Promise<Product[]> {
  await connection();
  return databaseConfigured() ? publicProducts() : products;
}

export async function featuredProduct(): Promise<Product | undefined> {
  await connection();
  if (!databaseConfigured()) return products[0];
  const [product] = await publicProducts(undefined, true);
  return product;
}

export const getProduct = cache(async (slug: string): Promise<Product | undefined> => {
  await connection();
  if (!databaseConfigured()) return products.find((product) => product.slug === slug);
  const [product] = await publicProducts(slug);
  return product;
});

export async function saveOrder(order: OrderInput): Promise<ActionState> {
  try {
    if (!databaseConfigured()) {
      orderLines(order.items, products);
      return { message: "현재 결제 준비 중입니다. 입력하신 정보와 주문은 저장되지 않았습니다." };
    }
    const { clientKey, profile } = tossCheckout();
    const saved = await createOrder(order, profile);
    const suffix = saved.items.length > 1 ? ` 외 ${saved.items.length - 1}건` : "";
    const orderName = saved.items[0].name.slice(0, 100 - suffix.length) + suffix;
    return { message: "", payment: {
      orderId: saved.number, token: order.requestId, amount: Number(saved.amount), orderName, clientKey,
    } };
  } catch (error) {
    return { message: shopErrorMessage(error, "주문을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.") };
  }
}

export async function lookupOrder({ number, phoneLast4 }: { number: string; phoneLast4: string }): Promise<ActionState> {
  if (!databaseConfigured()) return { message: "주문 조회 서비스 준비 중입니다." };
  const normalized = number.replace(/\s+/g, "").toUpperCase();
  const missing = { message: "입력하신 정보로 주문을 찾을 수 없습니다." };
  if (!/^BB-[0-9A-F]{20}$/.test(normalized)) return missing;
  try {
    const order = await receiptByPhone(normalized, phoneLast4);
    if (!order) return missing;
    return { message: "", order };
  } catch (error) {
    return { message: shopErrorMessage(error, "주문을 조회하지 못했습니다. 잠시 후 다시 시도해 주세요.") };
  }
}

export async function saveInquiry(inquiry: InquiryInput, source: "form" | "chatbot" = "form"): Promise<ActionState> {
  if (!databaseConfigured()) return { message: "문의 접수 서비스 준비 중입니다. 작성하신 내용은 저장되지 않았습니다." };
  try {
    await createInquiry(inquiry, source);
    return { message: "문의를 접수했습니다." };
  } catch (error) {
    return { message: shopErrorMessage(error, "문의를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.") };
  }
}
