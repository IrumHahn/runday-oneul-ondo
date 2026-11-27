import "server-only";

export function redactChatCredentials(text: string) {
  return text
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[가림]")
    .replace(/\bBB[\s-]*[0-9a-f]{6,}\b/gi, "[가림]")
    .replace(/(?:주문\s*(?:번호|코드)|송장\s*번호|연락처|전화번호|휴대폰|뒤\s*4\s*자리)\s*(?:는|은|가|:|=)?\s*[A-Z0-9][A-Z0-9 .-]*[0-9]/gi, "[가림]")
    .replace(/(?:\+?82[- .]?)?0?1[016789][- .()]?\d{3,4}[- .()]?\d{4}\b/g, "[가림]")
    .replace(/\d(?:[\d .-]*\d){3,}/g, "[가림]");
}

// 신원이나 주소를 소개하는 절은 개인 정보의 경계를 확실히 알 수 없으므로 통째로 뺀다.
export function anonymizeChatText(text: string, name = "", phone = "") {
  let cleaned = text.normalize("NFKC");
  for (const identity of [name, phone]) {
    if (identity.trim()) cleaned = cleaned.replaceAll(identity.trim().normalize("NFKC"), "[가림]");
  }
  return cleaned
    .split(/\r?\n|[,;]|(?<=[.!?])\s+/)
    .filter((part) => !/(?:제\s*이름|이름\s*[:=은이가]|성함|(?:저는|전)\s+[가-힣]{2,5}(?:이(?:에요|라고|고|며)|입니다|이고요)|(?:[가-힣]{2,5}|\[가림\])\s*(?:님입니다|님께|님[, ])|(?:주소|배송지|받는\s*곳|수령지)\s*[:=은이가]|[가-힣]{2,}(?:대로|로|길|동|읍|면|리)\s*\d|\d+\s*(?:동|호)(?:$|[\s,.]))/.test(part))
    .map(redactChatCredentials).join(" ")
    .replace(/(?:주문\s*(?:번호|코드)|송장\s*번호|연락처|전화번호|휴대폰)\s*[:=]\s*\[가림\]/g, "")
    .replaceAll("[가림]", "").replace(/\s+/g, " ").trim();
}

export function generalizeInquiry(message: string, name: string, phone: string) {
  const clean = anonymizeChatText(message, name, phone);
  const sentences = clean.match(/[^.!?]+[.!?]?/g) ?? [];
  const question = sentences.findLast((part) => /\?|(?:나요|까요|인가요|어떻게|얼마)/.test(part)) ?? sentences.at(-1) ?? "";
  return question.trim().replace(/^(?:안녕하세요\s*|저는\s*|제가\s*|저희\s*)+/, "")
    .replace(/(?:제|우리)\s+강아지/g, "강아지")
    .replace(/[.!?\s]+$/, "").trim();
}
