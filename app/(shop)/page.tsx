import Link from "next/link";
import { LatestPosts } from "../../components/blog";
import { listPublishedPosts } from "../../lib/blog";
import { mainPageMetadata } from "../../lib/seo";
import { ProductPurchase } from "../../components/purchase";
import { ProductPhoto } from "../../components/store";
import { UsePicker } from "../../components/use-picker";
import { brand, won } from "../../lib/brand";
import { featuredProduct, listProducts } from "../../lib/shop";

export const metadata = mainPageMetadata("/");

const nums = [
  ["470", "ml", "한 잔을 넉넉히 담는 용량"],
  ["1+1", "", "텀블러 1개와 뚜껑 1개"],
  ["0", "원", "텀블러 배송비"],
];

const steps = [
  ["I", "책상 위에 두고", "아침 햇살이 드는 책상, 노트북 옆에 세워 둡니다. 무광 겉면이라 손에 감기고 지문이 덜 묻습니다."],
  ["II", "가방 옆주머니에 꽂고", "일자형 몸통이라 일반 컵홀더와 가방 옆주머니에 들어갑니다."],
  ["III", "얼음 한 잔도 같이", "따뜻한 커피도, 얼음 커피도 같은 컵 하나에. 마개를 밀어 한 손으로 열고 닫습니다."],
];

const faqs = [
  ["한 구성에 무엇이 들어 있나요?", "텀블러 1개와 뚜껑 1개가 한 구성입니다. 주문 수량 1은 텀블러 하나입니다."],
  ["보온·보냉은 몇 시간 유지되나요?", "이중 스테인리스 구조의 보온보냉 텀블러입니다. 보온·보냉 시간은 측정하지 않아 숫자로 말씀드리지 않습니다."],
  ["언제 받을 수 있나요?", "결제를 확인한 뒤 순서대로 보내드립니다. 정확한 도착일은 주문 상태를 살핀 뒤 안내합니다."],
  ["색은 몇 가지인가요?", "세이지 그린(무광) 한 가지입니다."],
  ["교환·반품은 어떻게 하나요?", "단순 변심 반품은 상품을 받은 날부터 7일 안에 신청할 수 있습니다. 교환은 주문번호와 사유를 확인한 뒤 담당자가 안내합니다."],
];

export default async function Home() {
  const [product, products, posts] = await Promise.all([featuredProduct(), listProducts(), listPublishedPosts(3)]);
  if (!product) return <div className="home"><section className="sec"><div className="wrap"><h1 className="page-title">{brand.name}</h1><p>상품을 준비 중입니다.</p></div></section><LatestPosts posts={posts} /></div>;

  const others = products.filter((item) => item.slug !== product.slug).slice(0, 4);
  const available = product.options.some((option) => option.stock > 0);
  const desk = product.wearing;
  const lid = product.features[0]?.photo ?? product.cover;
  const bag = product.features[1]?.photo ?? product.mood;

  return <div className="home">
    <section className="hero">
      <ProductPhoto photo={desk} priority sizes="100vw" />
      <div className="wrap hero-in">
        <p className="kicker"><i>No. 01</i>Tumbler · Sage Green</p>
        <h1>매일 아침 <br className="mbr" />손에 드는 컵을, <em>하나로.</em></h1>
        <p className="hero-sub">470ml · 이중 스테인리스 · 세이지 그린 무광</p>
        <div className="hero-act">
          {available ? <Link href="#purchase" className="btn">{brand.purchaseLabel}</Link> : <p className="stock">{brand.soldOut}</p>}
          <span className="hero-price"><b>{won(product.price)}</b> · 무료배송</span>
        </div>
      </div>
      <span className="hero-cap">상품 데모 이미지</span>
    </section>

    <section className="sec story">
      <div className="wrap story-grid">
        <figure className="ph"><ProductPhoto photo={lid} sizes="(min-width: 900px) 50vw, 100vw" /><figcaption>투명 뚜껑 · 데모</figcaption></figure>
        <div>
          <p className="kicker"><i>01</i>시작한 장면</p>
          <h2 className="h2">책상 위, 컵 하나에 <em>손을 뻗는</em> 아침</h2>
          <p className="lede">아침 햇살이 드는 책상 위, 노트북과 노트 옆에 놓인 텀블러에 손을 뻗는 순간. 매일 손에 드는 컵을 하나로 정해 두고 싶었습니다.</p>
          <p>이중 스테인리스 구조의 470ml 텀블러. 투명 뚜껑의 마개를 밀어 한 손으로 열고 닫습니다.</p>
          <dl className="nums">{nums.map(([n, unit, label]) => <div key={label}><dt>{n}<small>{unit}</small></dt><dd>{label}</dd></div>)}</dl>
        </div>
      </div>
    </section>

    <section className="sec dark">
      <div className="wrap">
        <p className="kicker"><i>02</i>하루의 장면</p>
        <h2 className="h2">하나의 컵이 <em>지나가는</em> 하루</h2>
        <ol className="steps">{steps.map(([n, title, copy], index) => <li key={n}>
          <figure><ProductPhoto photo={[product.cover, bag, product.mood][index]} sizes="(min-width: 900px) 33vw, 100vw" /></figure>
          <span className="n">{n}</span><h3>{title}</h3><p>{copy}</p>
        </li>)}</ol>
      </div>
    </section>

    <section className="sec feat" id="purchase" tabIndex={-1}>
      <div className="wrap feat-grid">
        <figure className="ph"><ProductPhoto photo={product.cover} sizes="(min-width: 900px) 55vw, 100vw" /><figcaption>상품 데모 이미지</figcaption></figure>
        <div className="feat-info">
          <p className="kicker"><i>03</i>대표 상품</p>
          <h2 className="h2"><Link href={`/products/${product.slug}`}>{product.name}</Link></h2>
          <p className="feat-price"><b>{won(product.price)}</b><span>무료배송</span></p>
          <dl className="meta">
            <div><dt>용량</dt><dd>470ml</dd></div>
            <div><dt>색</dt><dd>세이지 그린(무광) 한 가지</dd></div>
            <div><dt>구성</dt><dd>텀블러 1개 + 뚜껑 1개</dd></div>
            <div><dt>발송</dt><dd>결제 확인 후 순서대로</dd></div>
          </dl>
          <ProductPurchase product={product} mobileBar />
          <Link className="arrow" href={`/products/${product.slug}`}>상세 보기</Link>
        </div>
      </div>
    </section>

    {others.length > 0 && <section className="sec tint">
      <div className="wrap">
        <p className="kicker"><i>04</i>다른 상품</p>
        <h2 className="h2">함께 <em>둘러보기</em></h2>
        <ul className="grid">{others.map((item) => <li key={item.slug}>
          <Link className="card" href={`/products/${item.slug}`}>
            <span className="im"><ProductPhoto photo={item.cover} sizes="(min-width: 900px) 25vw, 50vw" /></span>
            <span className="nm">{item.name}</span><span className="pr">{won(item.price)}</span>
          </Link>
        </li>)}</ul>
      </div>
    </section>}

    <section className="sec pick">
      <div className="wrap pick-grid">
        <div>
          <p className="kicker"><i>{others.length ? "05" : "04"}</i>쓰임 고르기</p>
          <h2 className="h2">내 하루에 <em>맞을까요</em></h2>
          <p className="lede">어떤 때 쓰실지 골라 보세요. 맞는 쓰임과 맞지 않는 쓰임을 솔직하게 알려드립니다.</p>
        </div>
        <UsePicker />
      </div>
    </section>

    <section className="sec dark visit">
      <div className="wrap">
        <p className="kicker"><i>Info</i>받기 전에</p>
        <dl className="visit-dl">
          <div><dt>Free</dt><dd><b>무료배송</b>텀블러는 배송비 없이 보내드립니다.</dd></div>
          <div><dt>In order</dt><dd><b>결제 확인 후 순서대로</b>정확한 도착일은 주문 상태를 살핀 뒤 안내합니다.</dd></div>
          <div><dt>7 days</dt><dd><b>단순 변심 반품</b>상품을 받은 날부터 7일 안에 신청할 수 있습니다.</dd></div>
        </dl>
        <Link className="arrow" href="/policy">배송·교환·환불 정책</Link>
      </div>
    </section>

    <section className="sec reviews">
      <div className="wrap rvhead">
        <div><p className="kicker"><i>Review</i>구매 후기</p><h2 className="h2">첫 후기를 <em>기다리고</em> 있어요</h2></div>
        <p className="rvempty">실제로 구매하신 분이 남긴 후기만 이곳에 싣습니다. 별점과 후기는 지어내지 않습니다.</p>
      </div>
    </section>

    <LatestPosts posts={posts} />

    <section className="sec" id="faq">
      <div className="wrap faqw">
        <div>
          <p className="kicker"><i>FAQ</i>담기 전에</p>
          <h2 className="h2">자주 묻는 <em>질문</em></h2>
          <p className="side">더 궁금한 점은 오른쪽 아래 상담창의 온이에게 묻거나 <Link href="/contact">문의</Link>로 남겨 주세요.</p>
        </div>
        <div className="faq">{faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </section>
  </div>;
}
