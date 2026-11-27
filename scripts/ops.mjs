import { readFile, stat } from "node:fs/promises";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import { closeDatabase, ShopError, shopErrorMessage } from "../lib/db.mjs";
import { adminInquiries, adminOrders, adminProducts, answerInquiry, dashboard, deleteProduct, orderActions, productFields, saveProduct, setStock, setVisibility, updateOrder } from "../lib/ledger.mjs";
import { maxProductImageBytes, uploadProductImage } from "../lib/product-image.mjs";

import { savePost } from "../lib/posts.mjs";
import { importProducts } from "./import-products.mjs";

const help = `오늘온도 운영 명령

npm run ops -- 도움말
npm run ops -- dashboard
npm run ops -- products list
npm run ops -- 상품가져오기 products.json
npm run ops -- products add 파일.json [--image 사진경로]
npm run ops -- products edit 슬러그 파일.json [--image 사진경로]
npm run ops -- products hide 슬러그
npm run ops -- products show 슬러그
npm run ops -- products delete 슬러그 --confirm
npm run ops -- stock set 슬러그 옵션코드 개수
npm run ops -- orders list
npm run ops -- orders update 주문번호 [--status 상태] [--carrier 택배사] [--tracking 송장번호]
npm run ops -- inquiries list
npm run ops -- post add 파일.json
npm run ops -- inquiries reply 문의번호 "답변" [--status pending|answered]

주문 상태: paid, preparing, shipped, delivered, cancelled, refunded
취소·환불과 상품 삭제는 사장님 확인 후 --confirm을 사용합니다.
상품 JSON 필드: slug, name, description, price, sale_price, options, cover, visible, source_url
options: [{"id":"yellow","label":"옐로우","stock":10}]
cover: {"src":"/photos/01-main.webp","alt":"세이지 그린 텀블러"}
글 JSON 필드: slug, title, description, body, product_slug, faq: [{"question":"질문","answer":"답변"}]
post add는 초안으로 저장합니다.
`;

function print(rows) {
  console.log(JSON.stringify(rows, null, 2));
}

function requireConfirmation(flags) {
  if (!flags.confirm) throw new ShopError("사장님 확인 후 --confirm을 사용해 주세요.");
}

async function productFromFile(path, originalSlug, image) {
  let fields;
  try {
    fields = JSON.parse(await readFile(path, "utf8"));
  } catch {
    throw new ShopError("상품 JSON 파일을 읽을 수 없습니다.");
  }
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) throw new ShopError("상품 JSON은 객체여야 합니다.");
  const current = originalSlug && (await adminProducts()).find(({ slug }) => slug === originalSlug);
  if (originalSlug && !current) throw new ShopError("상품을 찾을 수 없습니다.");
  const product = productFields({
    visible: false, source_url: "", ...current, ...fields,
    cover: { src: "", alt: "", ...current?.cover, ...fields.cover },
  });
  if (image) {
    let bytes;
    try {
      const info = await stat(image);
      if (!info.isFile()) throw new ShopError("업로드할 사진 파일을 확인해 주세요.");
      if (info.size > maxProductImageBytes) throw new ShopError("사진은 4MB 이하로 올려 주세요.");
      bytes = await readFile(image);
    } catch (error) {
      throw new ShopError(shopErrorMessage(error, "업로드할 사진 파일을 읽을 수 없습니다."));
    }
    product.cover.src = await uploadProductImage(bytes);
  }
  await saveProduct(product, originalSlug);
}

async function run(args, flags) {
  const [area, action, ...values] = args;
  if (area === "상품가져오기" && action && !values.length && !Object.keys(flags).length) return importProducts(action);
  const [first, second, third] = values;
  const command = [area, action].filter(Boolean).join(" ");
  const counts = {
    dashboard: 0, "products list": 0, "products add": 1, "products edit": 2, "products hide": 1, "products show": 1,
    "products delete": 1, "stock set": 3, "orders list": 0, "orders update": 1, "inquiries list": 0, "inquiries reply": 2, "post add": 1,
  };
  const allowed = {
    "products add": ["image"], "products edit": ["image"], "products delete": ["confirm"],
    "orders update": ["status", "carrier", "tracking", "confirm"], "inquiries reply": ["status"],
  };
  if (!Object.hasOwn(counts, command) || counts[command] !== values.length || Object.keys(flags).some((flag) => !allowed[command]?.includes(flag))) {
    throw new ShopError("명령 또는 인수를 확인해 주세요. npm run ops -- 도움말");
  }

  switch (command) {
    case "post add": {
      let input;
      try {
        input = JSON.parse(await readFile(first, "utf8"));
      } catch {
        throw new ShopError("글 JSON 파일을 읽을 수 없습니다.");
      }
      const post = await savePost(input);
      return print({ slug: post.slug, status: "draft" });
    }
    case "dashboard": return print(await dashboard());
    case "products list": return print(await adminProducts());
    case "orders list": return print((await adminOrders()).map(({ toss_payment_key, toss_profile, ...order }) => order));
    case "inquiries list": return print(await adminInquiries());
    case "products add": await productFromFile(first, undefined, flags.image); break;
    case "products edit": await productFromFile(second, first, flags.image); break;
    case "products hide":
    case "products show": await setVisibility(first, action === "show"); break;
    case "products delete":
      requireConfirmation(flags);
      await deleteProduct(first);
      break;
    case "stock set": await setStock(first, second, third); break;
    case "orders update":
      if (flags.status !== undefined && !Object.hasOwn(orderActions, flags.status)) throw new ShopError("주문 상태를 확인해 주세요.");
      if (flags.status === undefined && flags.carrier === undefined && flags.tracking === undefined) throw new ShopError("변경할 주문 정보가 필요합니다.");
      if (["cancelled", "refunded"].includes(flags.status)) requireConfirmation(flags);
      await updateOrder(first, flags);
      break;
    case "inquiries reply": await answerInquiry(first, second, flags.status); break;
  }
  console.log("저장했습니다.");
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" }, image: { type: "string" }, confirm: { type: "boolean" },
      status: { type: "string" }, carrier: { type: "string" }, tracking: { type: "string" },
    },
  });
  if (values.help || positionals.length === 0 || ["도움말", "help"].includes(positionals[0])) console.log(help);
  else {
    nextEnv.loadEnvConfig(process.cwd());
    await run(positionals, values);
  }
} catch (error) {
  console.error(shopErrorMessage(error, "명령을 완료하지 못했습니다. 인수와 장부 연결을 확인해 주세요."));
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
