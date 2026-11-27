import Link from "next/link";
import { postDescription, readingMinutes, type PostSummary } from "../lib/blog";
import { defaultMagazineCategory, magazineName, postPhoto } from "../lib/magazine.mjs";
import { postPath } from "../lib/seo";
import { ProductPhoto } from "./store";

type Story = PostSummary & { body_length: number };

export function PostLabel({ category, length }: { category: string; length: number }) {
  return <span className="blog-meta">
    <span className="blog-category">{category || defaultMagazineCategory}</span>
    <span>읽는 데 {readingMinutes(length)}분</span>
  </span>;
}

export function BlogCard({ post, featured = false }: { post: Story; featured?: boolean }) {
  const Title = featured ? "h2" : "h3";
  return <Link className={featured ? "blog-feature" : "card blog-card"} href={postPath(post.slug)}>
    <div className="blog-card-photo">
      <ProductPhoto photo={postPhoto(post)} priority={featured}
        sizes={featured ? "(min-width: 821px) 50vw, 100vw" : "(min-width: 821px) 33vw, 100vw"} />
    </div>
    <div className="blog-card-copy">
      <PostLabel category={post.category} length={post.body_length} />
      <Title>{post.title}</Title>
      <p>{postDescription(post)}</p>
      {featured && <span className="arrow">글 읽기</span>}
    </div>
  </Link>;
}

export function BlogCards({ posts }: { posts: Story[] }) {
  return <ul className="section-body blog-grid">{posts.map((post) => <li key={post.slug}><BlogCard post={post} /></li>)}</ul>;
}

export function LatestPosts({ posts }: { posts: Story[] }) {
  if (!posts.length) return null;
  return <section className="sec tint latest-posts" aria-labelledby="latest-posts">
    <div className="wrap">
      <p className="kicker"><i>Journal</i>읽을거리</p>
      <h2 className="h2" id="latest-posts">{magazineName}</h2>
      <BlogCards posts={posts} />
      <Link className="arrow" href="/blog">매거진 전체 보기</Link>
    </div>
  </section>;
}
