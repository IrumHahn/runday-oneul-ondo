import { mainPageMetadata } from "../../../lib/seo";
import Link from "next/link";
import { PageTitle, ProductPhoto } from "../../../components/store";
import { won } from "../../../lib/brand";
import { listProducts } from "../../../lib/shop";

export const metadata = mainPageMetadata("/products");

export default async function ProductsPage() {
  const products = await listProducts();
  return <section className="wrap page">
    <PageTitle>상품</PageTitle>
    {products.length ? <ul className="catalog">
      {products.map((product, index) => <li key={product.slug}>
        <Link className="catalog-item" href={`/products/${product.slug}`}>
          <ProductPhoto photo={product.cover} priority={index === 0} sizes="(min-width: 760px) 360px, 100vw" />
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          <strong>{won(product.price)}</strong>
          {product.options.every(({ stock }) => stock <= 0) && <span className="stock">품절</span>}
        </Link>
      </li>)}
    </ul> : <p>상품을 준비 중입니다.</p>}
  </section>;
}
