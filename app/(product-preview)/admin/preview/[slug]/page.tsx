import Link from "next/link";
import { notFound } from "next/navigation";
import { ShopProductDetail } from "../../../../../components/shop-product-detail";
import { LongProduct } from "../../../../../components/long-product";
import { hasAdminSession } from "../../../../../lib/admin-session";
import { pageMetadata } from "../../../../../lib/seo";
import { brand } from "../../../../../lib/brand";
import { databaseConfigured } from "../../../../../lib/db.mjs";
import { adminProductBySlug, catalogProduct } from "../../../../../lib/ledger.mjs";
import type { Photo, Product } from "../../../../../lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return pageMetadata({ title: "상품 미리보기", description: `${brand.name} 관리자용 상품 미리보기`,
    path: `/admin/preview/${encodeURIComponent(slug)}`, noindex: true });
}

export default async function ProductPreview({ params }: Props) {
  if (!await hasAdminSession()) notFound();
  if (!databaseConfigured()) notFound();
  const { slug } = await params;
  const row = await adminProductBySlug(slug);
  if (!row) notFound();

  const product: Product = catalogProduct(row);
  const page = product.detail?.page ?? undefined;
  const gallery: Photo[] = row.cover.gallery ?? [];
  return <>
    <div className="preview-bar">
      <div className="wrap">
        <strong>관리자 미리보기 · {row.visible ? "공개" : "숨김"}</strong>
        <Link href={`/admin?tab=products&edit=${encodeURIComponent(slug)}`}>상품 수정으로 돌아가기</Link>
      </div>
    </div>
    {page ? <LongProduct product={product} page={page} preview /> : <ShopProductDetail product={product} gallery={gallery} preview />}
  </>;
}
