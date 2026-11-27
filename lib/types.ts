export type Photo = { src: string; alt: string };

export type ProductInfo = { label: string; value: string };

/** 긴 상세페이지(스토리형 PDP). 관리자 「긴 상세페이지」에서 고치고 products.shop_detail.page 에 저장한다. */
export type DetailItem = [label: string, copy: string];
export type PageSection = "story" | "facts" | "steps" | "fit" | "days" | "package" | "questions" | "promises" | "shipping";
/** title 안의 *별표* 사이 글자는 강조(em)로 그린다. */
export type PageHeading = { kicker: string; title: string };
export type ProductPage = {
  opening: string;
  heroPhoto?: Photo;
  story: string[];
  facts: DetailItem[];
  closeups: Photo[];
  walkPhoto?: Photo;
  steps: DetailItem[];
  fit: string[];
  skip: string[];
  days: DetailItem[];
  package: DetailItem[];
  questions: DetailItem[];
  promises: DetailItem[];
  shipping: DetailItem[];
  headings?: Partial<Record<PageSection, PageHeading>>;
  captions?: { hero?: string; closeup?: string; walk?: string };
};

export type ShopDetail = {
  intro: string;
  points: string[];
  specs: ProductInfo[];
  category: string;
  detailImages: Photo[];
  page?: ProductPage | null;
};
export type SourceOriginal = {
  name: string;
  price: number;
  salePrice: number | null;
  category: string[];
  options: string[];
  stock: number | null;
};

export type Product = {
  slug: string;
  name: string;
  description: string;
  price: number;
  listPrice?: number;
  imported?: boolean;
  detail?: ShopDetail & { extraPhotos: Photo[] };
  options: { id: string; label: string; stock: number }[];
  cover: Photo;
  wearing: Photo;
  mood: Photo;
  highlights: string[];
  features: { title: string; description: string; photo: Photo }[];
};

export type CartLine = { slug: string; optionId: string; quantity: number };
export type CheckoutPayment = {
  orderId: string;
  token: string;
  amount: number;
  orderName: string;
  clientKey: string;
};

export type OrderSummary = {
  number: string;
  amount: number;
  lines: { name: string; option: string; quantity: number; unitPrice: number }[];
  buyer: string;
  payment: string;
  shipping: string;
  method: string;
  orderedAt: string;
  paidAt: string;
  carrier: string;
  trackingNumber: string;
};

export type ActionState = { message: string; payment?: CheckoutPayment; order?: OrderSummary };

export type OrderInput = {
  requestId: string;
  name: string;
  phone: string;
  address: string;
  items: CartLine[];
};

export type ChatLine = { role: "customer" | "shop"; text: string };
export type InquiryInput = { name: string; phone: string; message: string; transcript?: ChatLine[]; session?: string };
