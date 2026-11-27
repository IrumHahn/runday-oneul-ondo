export const chatTopics = ["배송", "교환·환불", "이 상품이 나에게 맞을까", "주문 조회"] as const;
export type ChatTopic = typeof chatTopics[number];

export type ChatCopy = {
  name: string;
  intro: string;
  greeting: string;
  handoff: string;
  quick: Record<ChatTopic, string>;
};

export type ChatProduct = { slug: string; name: string; price: string; cover: { src: string; alt: string } };

export type ChatReply = {
  text: string;
  next?: "order" | "inquiry" | "fit";
  product?: ChatProduct;
};
