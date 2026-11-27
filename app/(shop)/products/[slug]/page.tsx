import type { Metadata } from "next";
import { JsonLd } from "../../../../components/json-ld";
import { absoluteUrl, pageMetadata, productPath } from "../../../../lib/seo";
import type { Product } from "../../../../lib/types";
import { notFound } from "next/navigation";
import { ShopProductDetail } from "../../../../components/shop-product-detail";
import { LongProduct } from "../../../../components/long-product";
import { databaseConfigured } from "../../../../lib/db.mjs";
import { productDetails } from "../../../../data/product-details";
import { getProduct, listProducts } from "../../../../lib/shop";
import { TrackProductView } from "../../../../components/track-product-view";

type Props = { params: Promise<{ slug: string }> };

function detailPage(product: Product) {
  // 장부가 연결돼 있으면 장부의 긴 상세만 쓴다. 코드 기본값은 장부 없이 띄울 때만.
  return databaseConfigured() ? product.detail?.page ?? undefined
    : Object.hasOwn(productDetails, product.slug) ? productDetails[product.slug] : undefined;
}

function detailPhoto(product: Product, page: ReturnType<typeof detailPage>) {
  if (page) return page.heroPhoto ?? product.cover;
  return product.imported || product.detail || product.features.length === 0 ? product.cover : product.wearing;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  return pageMetadata({ title: product.name, description: product.description, path: productPath(product.slug),
    image: detailPhoto(product, detailPage(product)) });
}

export default async function ProductPage({ params }: Props) {
  const [product, products] = await Promise.all([getProduct((await params).slug), listProducts()]);
  if (!product) notFound();
  const related = products.filter((item) => item.slug !== product.slug).slice(0, 4);
  const page = detailPage(product);
  const photo = detailPhoto(product, page);
  const available = product.options.some((option) => option.stock > 0);
  return <>
    <TrackProductView slug={product.slug} price={product.price} />
    <JsonLd data={{ "@context": "https://schema.org", "@type": "Product",
      name: product.name, image: absoluteUrl(photo.src),
      offers: { "@type": "Offer", price: product.price, priceCurrency: "KRW",
        availability: available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } }} />
    {page ? <LongProduct product={product} page={page} related={related} />
      : <ShopProductDetail product={product} related={related} />}
  </>;
}
