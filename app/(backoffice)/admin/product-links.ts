export function productViewHref(product: { slug: string; visible: boolean }) {
  const slug = encodeURIComponent(product.slug);
  return product.visible ? `/products/${slug}` : `/admin/preview/${slug}`;
}
