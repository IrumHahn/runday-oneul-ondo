import { absoluteUrl, productPath } from "../../../lib/seo";
import { listProducts } from "../../../lib/shop";

function csvRow(fields: string[]) {
  return fields.map((field) => `"${field.replaceAll('"', '""')}"`).join(",");
}

export async function GET() {
  const products = await listProducts();
  const rows = products.map((product) => csvRow([
    product.slug,
    product.name,
    product.description,
    `${product.price} KRW`,
    product.options.some(({ stock }) => stock > 0) ? "in stock" : "out of stock",
    absoluteUrl(product.cover.src),
    absoluteUrl(productPath(product.slug)),
  ]));

  return new Response(["id,title,description,price,availability,image_link,link", ...rows, ""].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="catalog.csv"',
      "Cache-Control": "no-store",
    },
  });
}
