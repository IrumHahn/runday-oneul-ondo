import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BlogCards, PostLabel } from "../../../../components/blog";
import { JsonLd } from "../../../../components/json-ld";
import { ProductPhoto } from "../../../../components/store";
import { getPublishedPost, listPublishedPosts, postDate, postDescription } from "../../../../lib/blog";
import { brand, won } from "../../../../lib/brand";
import { magazineName, postPhoto } from "../../../../lib/magazine.mjs";
import { replacementPostSlug } from "../../../../lib/posts.mjs";
import { absoluteUrl, magazineImage, pageMetadata, postPath, productPath } from "../../../../lib/seo";
import { getProduct } from "../../../../lib/shop";

type Props = { params: Promise<{ slug: string }> };

async function resolvePost(slug: string) {
  const replacement = replacementPostSlug(slug);
  if (replacement && await getPublishedPost(replacement)) permanentRedirect(postPath(replacement));
  const post = await getPublishedPost(slug);
  if (!post) notFound();
  return post;
}

export async function generateMetadata({ params }: Props) {
  const post = await resolvePost((await params).slug);
  const image = magazineImage(`post-${post.slug}`, `${post.title} · ${postPhoto(post).alt}`, post.updated_at);
  return pageMetadata({ title: post.title, description: postDescription(post), path: postPath(post.slug), type: "article", image });
}

export default async function PostPage({ params }: Props) {
  const post = await resolvePost((await params).slug);
  const [product, related] = await Promise.all([
    post.product_slug ? getProduct(post.product_slug) : undefined,
    listPublishedPosts(2, post.slug),
  ]);
  const photo = postPhoto(post);
  const available = product?.options.some((option) => option.stock > 0);
  const faq = post.faq.filter(({ question, answer }) => question && answer);
  const [opening, ...body] = post.body.trim().split(/\r?\n\s*\r?\n/);
  const article = {
    "@type": "Article",
    headline: post.title,
    description: opening,
    image: absoluteUrl(photo.src),
    mainEntityOfPage: absoluteUrl(postPath(post.slug)),
    datePublished: post.published_at.toISOString(),
    author: { "@type": "Organization", name: brand.name, url: absoluteUrl("/") },
  };
  const faqPage = {
    "@type": "FAQPage",
    mainEntity: faq.map(({ question, answer }) => ({
      "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return <>
    <article className="wrap page blog-article">
      <JsonLd data={{ "@context": "https://schema.org", "@graph": [article, ...(faq.length ? [faqPage] : [])] }} />
      <div className="blog-reading">
        <header>
          <Link href="/blog" className="back-link">← {magazineName}</Link>
          <div><PostLabel category={post.category} length={post.body.length} /></div>
          <h1>{post.title}</h1>
          <p className="blog-byline">{brand.name} · <time dateTime={post.published_at.toISOString()}>{postDate(post.published_at)}</time></p>
        </header>
        <p className="blog-opening">{opening}</p>
        <figure className="blog-article-photo">
          <ProductPhoto photo={photo} priority sizes="(min-width: 821px) 740px, 100vw" />
          <figcaption>상품 데모 이미지</figcaption>
        </figure>
        <div className="blog-body">{body.map((block, index) => {
          const [first, ...lines] = block.split(/\r?\n/);
          return /^##\s/.test(first) ? <div key={index}><h2>{first.replace(/^##\s+/, "")}</h2>
            {lines.length > 0 && <p>{lines.join("\n")}</p>}</div> : <p key={index}>{block}</p>;
        })}</div>
        {post.pull_quote && <blockquote className="blog-quote"><strong>{post.pull_quote}</strong></blockquote>}
        {faq.length > 0 && <section className="blog-faq" aria-labelledby="post-faq">
          <h2 id="post-faq">자주 묻는 질문</h2>
          <div className="faq-list">{faq.map(({ question, answer }) => <details key={question}>
            <summary>{question}</summary><p>{answer}</p>
          </details>)}</div>
        </section>}
        {product && <section className="blog-related" aria-labelledby="related-product">
          <h2 id="related-product">글에 나온 상품</h2>
          <div className="card blog-product">
            <Link href={productPath(product.slug)} className="blog-product-photo" aria-label={product.name}>
              <ProductPhoto photo={product.cover} sizes="160px" />
            </Link>
            <div>
              <h3><Link href={productPath(product.slug)}>{product.name}</Link></h3>
              <p>{won(product.price)}</p>
              {available ? <Link className="button primary" href={`${productPath(product.slug)}#purchase`}>구매하기</Link> : <p>현재 품절입니다.</p>}
            </div>
          </div>
        </section>}
      </div>
    </article>
    {related.length > 0 && <section className="sec tint blog-more" aria-labelledby="more-stories">
      <div className="wrap">
        <p className="kicker"><i>More</i>다른 글</p>
        <h2 className="h2" id="more-stories">다른 글 읽기</h2>
        <BlogCards posts={related} />
      </div>
    </section>}
  </>;
}
