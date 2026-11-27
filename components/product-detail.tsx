import Link from "next/link";
import { defaultHeadings } from "../data/product-details";
import type { PageSection, ProductPage } from "../lib/types";
import { ProductPhoto, SectionHeading } from "./store";

/** "책상 위에서 *정한 컵*" → 별표 사이를 <em>으로 */
export function Title({ text }: { text: string }) {
  return <>{text.split(/\*([^*]+)\*/).map((part, index) => index % 2 ? <em key={index}>{part}</em> : part)}</>;
}

function Heading({ page, section, index }: { page: ProductPage; section: PageSection; index?: string }) {
  const custom = page.headings?.[section];
  const fallback = defaultHeadings[section];
  return <SectionHeading kicker={custom?.kicker || fallback.kicker} index={index}><Title text={custom?.title || fallback.title} /></SectionHeading>;
}

const pad = (n: number) => String(n).padStart(2, "0");
const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** 긴 상세의 본문 구역들. 08 느린볕 상세의 순서(이야기 → 특징 → 쓰는 법 → 맞춤 → 구성)를 따른다. */
export function ProductDetailSections({ detail }: { detail: ProductPage }) {
  const captions = detail.captions ?? {};
  let n = 0;
  const next = () => pad(++n);
  return <div className="long-detail">
    {detail.story.length > 0 && <section className="pdsec intro" id="story">
      <div className="wrap intro-grid">
        <div><Heading page={detail} section="story" index={next()} /></div>
        <div className="intro-copy">
          {detail.story.map((line, index) => <p key={index} className={index === 0 ? "lede" : undefined}>{line}</p>)}
        </div>
      </div>
    </section>}

    {(detail.facts.length > 0 || detail.closeups.length > 0) && <section className="pdsec tint" id="points">
      <div className="wrap">
        <Heading page={detail} section="facts" index={next()} />
        {detail.facts.length > 0 && <ol className="points">
          {detail.facts.map(([label, copy], index) => <li key={index}>
            <span className="n" aria-hidden="true">{pad(index + 1)}</span><h3>{label}</h3><p>{copy}</p>
          </li>)}
        </ol>}
        {detail.closeups.length > 0 && <div className="closeups">
          {detail.closeups.map((photo, index) => <figure key={index}>
            <ProductPhoto photo={photo} sizes="(min-width: 900px) 45vw, 100vw" />
            <figcaption>{photo.alt}{captions.closeup && <span> · {captions.closeup}</span>}</figcaption>
          </figure>)}
        </div>}
      </div>
    </section>}

    {detail.steps.length > 0 && <section className="pdsec brew" id="use">
      <div className="wrap">
        <div className={detail.walkPhoto ? "brew-grid" : "brew-grid solo"}>
          {detail.walkPhoto && <figure className="bimg">
            <ProductPhoto photo={detail.walkPhoto} sizes="(min-width: 900px) 45vw, 100vw" />
            {captions.walk && <figcaption>{captions.walk}</figcaption>}
          </figure>}
          <div>
            <Heading page={detail} section="steps" index={next()} />
            <ol>{detail.steps.map(([label, copy], index) => <li key={index}>
              <span className="n" aria-hidden="true">{roman[index] ?? index + 1}</span>
              <div><h3>{label}</h3><p>{copy}</p></div>
            </li>)}</ol>
          </div>
        </div>
        {detail.days.length > 0 && <div className="after">
          <p className="kicker">{detail.headings?.days?.kicker || defaultHeadings.days.kicker}</p>
          <dl>{detail.days.map(([label, copy], index) => <div key={index}><dt>{label}</dt><dd>{copy}</dd></div>)}</dl>
        </div>}
      </div>
    </section>}

    {(detail.fit.length > 0 || detail.skip.length > 0) && <section className="pdsec" id="fit">
      <div className="wrap">
        <Heading page={detail} section="fit" index={next()} />
        <div className="cmp">
          {detail.fit.length > 0 && <div>
            <h3><i>Yes</i>이런 분께 맞아요</h3>
            <ul>{detail.fit.map((line, index) => <li key={index}>{line}</li>)}</ul>
          </div>}
          {detail.skip.length > 0 && <div className="no">
            <h3><i>Not for</i>이런 분께는 안 맞아요</h3>
            <ul>{detail.skip.map((line, index) => <li key={index}>{line}</li>)}</ul>
          </div>}
        </div>
      </div>
    </section>}

    {(detail.package.length > 0 || detail.shipping.length > 0) && <section className="pdsec tint" id="spec">
      <div className="wrap spec">
        <div><Heading page={detail} section="package" index={next()} /></div>
        <div>
          {detail.package.length > 0 && <dl>{detail.package.map(([label, copy], index) => <div key={index}><dt>{label}</dt><dd>{copy}</dd></div>)}</dl>}
          {detail.shipping.length > 0 && <>
            <h3 className="spec-sub">배송과 교환</h3>
            <dl>{detail.shipping.map(([label, copy], index) => <div key={index}><dt>{label}</dt><dd>{copy}</dd></div>)}</dl>
            <Link href="/policy" className="arrow">배송·교환·환불 자세히 보기</Link>
          </>}
        </div>
      </div>
    </section>}

    {detail.questions.length > 0 && <section className="pdsec" id="qna">
      <div className="wrap faqw">
        <div><Heading page={detail} section="questions" index={next()} />
          <p className="side">답이 없는 질문은 상담창이나 <Link href="/contact">문의 남기기</Link>로 보내 주세요.</p></div>
        <div className="faq">
          {detail.questions.map(([question, answer], index) => <details key={index}>
            <summary>{question}</summary><p>{answer}</p>
          </details>)}
        </div>
      </div>
    </section>}

    {detail.promises.length > 0 && <section className="pdsec promises">
      <div className="wrap">
        <Heading page={detail} section="promises" index={next()} />
        <ul>{detail.promises.map(([label, copy], index) => <li key={index}>
          <span className="n" aria-hidden="true">{pad(index + 1)}</span><h3>{label}</h3><p>{copy}</p>
        </li>)}</ul>
      </div>
    </section>}
  </div>;
}
