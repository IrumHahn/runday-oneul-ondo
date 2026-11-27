import Link from "next/link";
import { notFound } from "next/navigation";
import { postDate } from "../../../lib/blog";
import { magazineCategories, magazinePhotos } from "../../../lib/magazine.mjs";
import { adminProducts } from "../../../lib/ledger.mjs";
import { adminPost, adminPosts } from "../../../lib/posts.mjs";
import { postPath } from "../../../lib/seo";
import { editPost } from "./actions";
import { ActionForm } from "./forms";

const listPath = "/admin?tab=blog";

type AdminPost = {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  category: string;
  cover_src: string;
  cover_alt: string;
  pull_quote: string;
  faq: { question: string; answer: string }[];
  product_slug: string | null;
  published_at: Date | null;
  updated_at: Date;
};

export async function BlogAdmin({ edit, isNew, saved }: { edit?: string; isNew: boolean; saved: boolean }) {
  if (!edit && !isNew) {
    const posts: Pick<AdminPost, "id" | "slug" | "title" | "published_at" | "updated_at">[] = await adminPosts();
    return <section className="card flush">
      <div className="card-head padded"><h2>글 목록</h2><Link className="btn btn-primary" href={`${listPath}&view=new`}>글 쓰기</Link></div>
      {posts.length > 0 ? <table className="table">
        <thead><tr><th scope="col">제목</th><th scope="col">상태</th><th scope="col" className="hide-sm">최근 수정</th></tr></thead>
        <tbody>{posts.map((post) => <tr key={post.id}>
          <td><Link className="strong-link" href={`${listPath}&edit=${encodeURIComponent(post.slug)}`}>{post.title}</Link></td>
          <td><span className={`pill ${post.published_at ? "pill-green" : "pill-gray"}`}>{post.published_at ? "발행" : "초안"}</span></td>
          <td className="hide-sm">{postDate(post.updated_at)}</td>
        </tr>)}</tbody>
      </table> : <p className="padded">아직 작성한 글이 없어요.</p>}
    </section>;
  }

  const [post, products]: [AdminPost | undefined, { slug: string; name: string; visible: boolean }[]] =
    await Promise.all([edit ? adminPost(edit) : undefined, adminProducts()]);
  if (edit && !post) notFound();

  return <section className="card">
    <div className="card-head">
      <div><Link className="text-link" href={listPath}>← 글 목록</Link><h2>{post ? "글 수정" : "새 글"}</h2></div>
      {post?.published_at && <Link className="btn btn-secondary" href={postPath(post.slug)} target="_blank" rel="noreferrer">발행 글 보기</Link>}
    </div>
    {saved && <p className="banner" role="status">{post?.published_at ? "발행 상태로 저장했어요." : "초안으로 저장했어요."}</p>}
    <ActionForm key={post?.updated_at.toISOString() ?? "new"} action={editPost} label="글 저장" className="blog-editor">
      <input type="hidden" name="id" value={post?.id ?? ""} />
      <div className="fields">
        <label className="wide">제목<input name="title" required maxLength={140} defaultValue={post?.title} /></label>
        <label>글 주소<input name="slug" required maxLength={100} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" defaultValue={post?.slug} placeholder="yellow-boots-guide" /></label>
        <label>상태<select name="status" defaultValue={post?.published_at ? "published" : "draft"}>
          <option value="draft">초안</option><option value="published">발행</option>
        </select></label>
        <label>글 종류<select name="category" defaultValue={post?.category ?? ""}>
          <option value="">아침 노트</option>
          {magazineCategories.map((category) => <option key={category}>{category}</option>)}
        </select></label>
        <label>대표 사진<select name="cover_src" defaultValue={post?.cover_src ?? ""}>
          <option value="">기본 사진</option>
          {magazinePhotos.map(({ src, alt }) => <option key={src} value={src}>{alt}</option>)}
        </select></label>
        <label className="wide">사진 설명<input name="cover_alt" maxLength={200} defaultValue={post?.cover_alt} /></label>
        <label className="wide">뽑은 문장<input name="pull_quote" maxLength={250} defaultValue={post?.pull_quote} /></label>
        <label className="wide">요약<textarea name="description" rows={2} maxLength={250} defaultValue={post?.description} /></label>
        <div className="wide product-field">
          <label htmlFor="blog-body">본문</label>
          <small className="muted" id="blog-body-help">첫 문단에 제목의 답을 적어 주세요. 문단 사이는 한 줄을 비우고, 소제목은 ‘## ’로 시작해요.</small>
          <textarea id="blog-body" name="body" aria-describedby="blog-body-help" rows={14} maxLength={30000} defaultValue={post?.body} />
        </div>
        <label className="wide">관련 상품<select name="product_slug" defaultValue={post?.product_slug ?? ""}>
          <option value="">상품 선택</option>
          {products.map((product) => <option key={product.slug} value={product.slug}>{product.name}{product.visible ? "" : " (숨김)"}</option>)}
          {post?.product_slug && !products.some(({ slug }) => slug === post.product_slug) &&
            <option value={post.product_slug}>{post.product_slug} (판매 종료)</option>}
        </select></label>
      </div>
      <div className="blog-faq-fields">
        <h3>자주 묻는 질문</h3>
        <p className="muted">발행할 때는 공개 상품과 요약, 본문, FAQ 3개가 필요해요.</p>
        {[0, 1, 2].map((index) => <div key={index} className="fields one">
          <label>질문 {index + 1}<input name={`question${index}`} maxLength={200} defaultValue={post?.faq[index]?.question} /></label>
          <label>답변 {index + 1}<textarea name={`answer${index}`} rows={3} maxLength={1500} defaultValue={post?.faq[index]?.answer} /></label>
        </div>)}
      </div>
    </ActionForm>
  </section>;
}
