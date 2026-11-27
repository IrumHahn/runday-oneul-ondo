import { pageMetadata } from "../../../lib/seo";
import { CartView } from "../../../components/cart-view";
import { PageTitle } from "../../../components/store";
import { listProducts } from "../../../lib/shop";

export const metadata = pageMetadata({ title: "장바구니", description: "담은 상품과 옵션, 수량을 확인하고 주문을 준비하세요.", path: "/cart", noindex: true });

export default async function CartPage() {
  return <section className="wrap page"><PageTitle>장바구니</PageTitle>
    <CartView products={await listProducts()} />
  </section>;
}
