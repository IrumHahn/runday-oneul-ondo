"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { won } from "../../../lib/brand";
import type { Photo, Product, ShopDetail, SourceOriginal } from "../../../lib/types";
import { editProduct, uploadEditorPhoto, type ProductResult } from "./actions";
import { defaultHeadings } from "../../../data/product-details";
import { formatOptions, pageSectionLabels, pairText, parseProductForm, photoLimit, photoText, photoTypes, slugFromName } from "./product-fields";

export type AdminProduct = Product & {
  cover: Photo & { gallery?: Photo[] };
  sale_price: number | null;
  stock: string;
  visible: boolean;
  source_url: string;
  shop_detail?: ShopDetail | null;
  import_source?: string;
  imported_at?: Date | string | null;
  review_pending?: boolean;
  source_sold_out?: boolean;
  source_original?: SourceOriginal | null;
};

type EditorPhoto = Photo & { id: string; file?: File; editable?: boolean };
type Errors = NonNullable<ProductResult["errors"]>;

function Field({ name, title, hint, errors, children }: {
  name: string;
  title: string;
  hint: string;
  errors: Errors;
  children: (props: { id: string; "aria-describedby": string; "aria-invalid": boolean }) => ReactNode;
}) {
  const error = errors[name];
  return <div className="product-field">
    <label htmlFor={name}>{title}</label>
    {children({ id: name, "aria-describedby": name + (error ? "-hint " + name + "-error" : "-hint"), "aria-invalid": Boolean(error) })}
    {error && <p id={name + "-error"} className="product-error" role="alert">{error}</p>}
    <p id={name + "-hint"} className="product-hint">{hint}</p>
  </div>;
}

function Thumbnail({ photo }: { photo: EditorPhoto }) {
  const [localUrl, setLocalUrl] = useState("");
  useEffect(() => {
    if (!photo.file) return;
    const url = URL.createObjectURL(photo.file);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo.file]);
  const src = photo.file ? localUrl : photo.src.trim();
  if (!/^blob:|^\/photos\/[a-zA-Z0-9._-]+$|^https?:\/\//i.test(src)) return <span className="product-photo-empty">미리보기</span>;
  return <img className="product-photo-thumb" src={src} alt={photo.alt || photo.file?.name || ""} />;
}

export function ProductEditorForm({ product }: { product?: AdminProduct }) {
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [manualSlug, setManualSlug] = useState(Boolean(product));
  const [visible, setVisible] = useState(product?.visible ?? false);
  const [photos, setPhotos] = useState<EditorPhoto[]>(() =>
    (product?.cover.gallery ?? (product ? [product.cover] : [])).map(({ src, alt }, index) => ({ src, alt, id: "saved-" + index })),
  );
  const [noOptions, setNoOptions] = useState(product?.options.length === 1 && product.options[0].id === "single");
  const [detailPhotos, setDetailPhotos] = useState<EditorPhoto[]>(() =>
    (product?.shop_detail?.detailImages ?? []).map((photo, index) => ({ ...photo, id: `detail-${index}` })),
  );
  const [detailNotice, setDetailNotice] = useState("");
  const page = product?.shop_detail?.page;
  const photoChoices = [...photos, ...detailPhotos].filter(({ src, file }) => !file && src.trim());
  const [photoNotice, setPhotoNotice] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const [result, submit, pending] = useActionState(async (_previous: ProductResult, data: FormData): Promise<ProductResult> => {
    const prepared = photos.map(({ src, alt, file }) => ({ src: src.trim(), alt: alt.trim(), file }));
    const { errors } = parseProductForm(data, prepared);
    if (Object.keys(errors).length) return { message: "", errors };

    const groups = [
      { entries: prepared, savedPhotos: photos, setSavedPhotos: setPhotos, prefix: "photo", detail: false },
      { entries: detailPhotos.map((photo) => ({ ...photo })), savedPhotos: detailPhotos, setSavedPhotos: setDetailPhotos, prefix: "detail", detail: true },
    ];
    for (const { entries, savedPhotos, setSavedPhotos, prefix, detail } of groups) {
      for (const [index, photo] of entries.entries()) {
        if (photo.file) {
          const upload = new FormData();
          upload.set("photo", photo.file);
          if (detail) upload.set("detail", "yes");
          let response;
          try {
            response = await uploadEditorPhoto(upload);
          } catch {
            return { message: "사진 업로드 연결이 끊겼어요. 다시 저장해 주세요." };
          }
          if (!response.src) return { message: response.message || "사진을 올리지 못했어요." };
          photo.src = response.src;
          setSavedPhotos((current) => current.map((entry) => entry.id === savedPhotos[index].id ? { ...entry, src: photo.src, file: undefined } : entry));
        }
        data.append(`${prefix}Src`, photo.src);
        data.append(`${prefix}Alt`, photo.alt);
      }
    }
    return editProduct(data);
  }, { message: "" });
  const errors = result.errors ?? {};
  const [changed, setChanged] = useState<Set<string>>(() => new Set());
  const activeErrors = Object.fromEntries(Object.entries(errors).filter(([key]) => !changed.has(key)));
  useEffect(() => {
    if (!result.errors) return;
    const invalid = form.current?.querySelector<HTMLElement>("[aria-invalid=true]");
    invalid?.focus();
  }, [result]);

  function changePhoto(index: number, value: Partial<EditorPhoto>) {
    setPhotos(photos.map((photo, position) => position === index ? { ...photo, ...value } : photo));
  }

  function clearPhotoErrors() {
    setPhotoNotice("");
    setChanged((current) => new Set([...current, ...Object.keys(errors).filter((key) => /^(photo|alt)-|^photos$/.test(key))]));
  }

  function movePhoto(index: number, offset: number) {
    const next = [...photos];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    clearPhotoErrors();
    setPhotos(next);
  }

  return <form className="product-editor" ref={form} action={submit} noValidate onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setChanged(new Set());
    startTransition(() => submit(data));
  }} onChange={(event) => {
    const input = event.target;
    if (input.id) setChanged((current) => new Set([...current, input.id]));
    if (input.id === "name" && !manualSlug) setChanged((current) => new Set([...current, "slug"]));
  }}>
    <fieldset disabled={pending}>
      {product && <input type="hidden" name="originalSlug" value={product.slug} />}
      <div className="product-editor-grid">
        <div className="product-editor-column">
          <section className="product-panel">
            <h2>기본 정보</h2>
            <Field name="name" title="상품명" hint="손님이 볼 이름이에요. 예) 오늘온도 데일리 텀블러 470ml" errors={activeErrors}>
              {(props) => <input {...props} name="name" defaultValue={product?.name} onChange={(event) => {
                if (!manualSlug) setSlug(slugFromName(event.currentTarget.value));
              }} />}
            </Field>
            <Field name="slug" title="주소 이름 (슬러그)" hint="상품 주소의 마지막 부분이에요. 직접 바꿀 수 있어요. 예) rain-boots-4" errors={activeErrors}>
              {(props) => <input {...props} name="slug" value={slug} autoCapitalize="none" spellCheck={false}
                onChange={(event) => { setManualSlug(true); setSlug(event.currentTarget.value); }} />}
            </Field>
            <Field name="description" title="상품 설명" hint="소재나 구성 등 손님이 알아야 할 내용을 적어요. 예) 텀블러 1개와 뚜껑 1개가 한 구성이에요." errors={activeErrors}>
              {(props) => <textarea {...props} name="description" rows={5} defaultValue={product?.description} />}
            </Field>
          </section>
          <section className="product-panel">
            <h2>가격</h2>
            <div className="product-price-grid">
              <Field name="price" title="판매가" hint="원 단위로 숫자만 써 주세요. 예) 24900" errors={activeErrors}>
                {(props) => <input {...props} name="price" inputMode="numeric" defaultValue={product?.price} />}
              </Field>
              <Field name="sale_price" title="할인가 (선택)" hint="할인할 때만 숫자로 입력해요. 예) 19900" errors={activeErrors}>
                {(props) => <input {...props} name="sale_price" inputMode="numeric" defaultValue={product?.sale_price ?? ""} />}
              </Field>
            </div>
          </section>
          <section className="product-panel">
            <h2>옵션과 재고</h2>
            <label className="check"><input type="checkbox" name="noOptions" checked={noOptions} onChange={(event) => setNoOptions(event.currentTarget.checked)} />고를 옵션이 없는 단품</label>
            {noOptions ? <Field name="singleStock" title="단품 재고" hint={product ? "등록한 재고 변경은 재고 메뉴에서 해 주세요." : "판매 가능한 수량을 입력해 주세요."} errors={activeErrors}>
              {(props) => <input {...props} name="singleStock" inputMode="numeric" defaultValue={product?.options.find(({ id }) => id === "single")?.stock ?? 0} />}
            </Field> :
            <Field name="options" title="옵션과 재고" hint="한 줄에 하나씩 코드 | 옵션명 | 재고 순으로 입력해요. 예) yellow | 옐로우 | 10" errors={activeErrors}>
              {(props) => <textarea {...props} name="options" rows={5} placeholder={"yellow | 옐로우 | 10\nblue | 블루 | 5"}
                defaultValue={formatOptions(product?.options.filter(({ id }) => id !== "single") ?? [])} spellCheck={false} />}
            </Field>}
            {product && <p className="product-hint">기존 옵션은 코드를 유지하고, 재고는 <a href="/admin?tab=inventory">재고 메뉴</a>에서 바꿔 주세요.</p>}
          </section>
          <section className="product-panel">
            <h2>판매 상세</h2>
            <Field name="intro" title="한 줄 소개" hint="상품 상세 첫 문장에 쓰여요." errors={activeErrors}>
              {(props) => <input {...props} name="intro" maxLength={200} defaultValue={product?.shop_detail?.intro} />}
            </Field>
            {[1, 2, 3].map((index) => <Field key={index} name={`point${index}`} title={`핵심 포인트 ${index}`} hint="손님이 알아두면 좋은 사실을 짧게 써 주세요." errors={activeErrors}>
              {(props) => <input {...props} name={`point${index}`} maxLength={300} defaultValue={product?.shop_detail?.points?.[index - 1]} />}
            </Field>)}
            <Field name="specs" title="상품정보 표" hint="한 줄에 하나씩 항목 | 값으로 입력해 주세요." errors={activeErrors}>
              {(props) => <textarea {...props} name="specs" rows={6} defaultValue={product?.shop_detail?.specs?.map(({ label, value }) => `${label} | ${value}`).join("\n")} />}
            </Field>
            <Field name="category" title="분류" hint="예) 텀블러" errors={activeErrors}>
              {(props) => <input {...props} name="category" maxLength={100} defaultValue={product?.shop_detail?.category} />}
            </Field>
          </section>
          <section className="product-panel long-page-panel">
            <h2>긴 상세페이지</h2>
            <p className="product-hint">대표 텀블러 상세처럼 이야기·가까이 보기·FAQ가 이어지는 상세예요. <b>첫 문장을 비우면</b> 긴 상세를 쓰지 않고 기본 상세로 보여요. 비운 칸의 섹션은 화면에서 빠져요.</p>
            <Field name="page_opening" title="첫 문장" hint="상세 첫 화면의 큰 문장이에요. 예) 출근길에도 책상 위에서도, 같은 컵 하나로." errors={activeErrors}>
              {(props) => <input {...props} name="page_opening" maxLength={200} defaultValue={page?.opening} />}
            </Field>
            {photoChoices.length > 0 && <details className="long-page-photos">
              <summary>쓸 수 있는 사진 주소 보기 ({photoChoices.length}장)</summary>
              <p className="product-hint">사진 칸에는 <code>사진 주소 | 설명</code> 형식으로 붙여 넣어요. 「복사」를 누르면 그 형식으로 복사돼요. 새로 올린 사진은 한 번 저장한 뒤에 주소가 생겨요.</p>
              <ul>{photoChoices.map((photo, index) => <li key={index}>
                <img src={photo.src} alt="" />
                <span>{photo.alt || "설명 없음"}</span>
                <button type="button" onClick={() => navigator.clipboard?.writeText(photoText(photo))}>복사</button>
              </li>)}</ul>
            </details>}
            <Field name="page_hero" title="첫 화면 사진" hint="사진 주소 | 설명. 비우면 대표 사진을 써요." errors={activeErrors}>
              {(props) => <input {...props} name="page_hero" defaultValue={photoText(page?.heroPhoto)} spellCheck={false} />}
            </Field>
            <Field name="page_story" title="이야기" hint="한 줄에 한 문장씩 써요." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_story" rows={5} defaultValue={page?.story.join("\n")} />}
            </Field>
            <Field name="page_facts" title="가까이 보기 (사실)" hint="한 줄에 하나씩 짧은 이름 | 설명. 예) 2m 표시 | 줄 중간에 새겨진 표시예요." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_facts" rows={5} defaultValue={pairText(page?.facts)} />}
            </Field>
            <Field name="page_closeups" title="가까이 본 사진" hint="한 줄에 한 장씩 사진 주소 | 설명. 최대 6장이에요." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_closeups" rows={3} defaultValue={page?.closeups.map(photoText).join("\n")} spellCheck={false} />}
            </Field>
            <Field name="page_steps" title="처음 쓰는 순서" hint="한 줄에 한 단계씩 단계 이름 | 설명." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_steps" rows={4} defaultValue={pairText(page?.steps)} />}
            </Field>
            <Field name="page_walk" title="순서 옆 사진" hint="사진 주소 | 설명. 비우면 순서만 보여요." errors={activeErrors}>
              {(props) => <input {...props} name="page_walk" defaultValue={photoText(page?.walkPhoto)} spellCheck={false} />}
            </Field>
            <Field name="page_fit" title="이런 분께 맞아요" hint="한 줄에 하나씩 써요." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_fit" rows={3} defaultValue={page?.fit.join("\n")} />}
            </Field>
            <Field name="page_skip" title="이런 분께는 안 맞아요" hint="한 줄에 하나씩 써요." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_skip" rows={3} defaultValue={page?.skip.join("\n")} />}
            </Field>
            <Field name="page_days" title="두 장면" hint="한 줄에 하나씩 장면 이름 | 설명. 보통 「두기 전」「둔 뒤」 두 줄이에요." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_days" rows={2} defaultValue={pairText(page?.days)} />}
            </Field>
            <Field name="page_package" title="구성" hint="한 줄에 하나씩 항목 | 값." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_package" rows={3} defaultValue={pairText(page?.package)} />}
            </Field>
            <Field name="page_questions" title="자주 묻는 질문" hint="한 줄에 하나씩 질문 | 답." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_questions" rows={5} defaultValue={pairText(page?.questions)} />}
            </Field>
            <Field name="page_promises" title="첫 구매 약속" hint="한 줄에 하나씩 약속 | 설명." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_promises" rows={3} defaultValue={pairText(page?.promises)} />}
            </Field>
            <Field name="page_shipping" title="배송과 교환" hint="한 줄에 하나씩 항목 | 내용." errors={activeErrors}>
              {(props) => <textarea {...props} name="page_shipping" rows={3} defaultValue={pairText(page?.shipping)} />}
            </Field>
            <details className="long-page-headings">
              <summary>섹션 제목·사진 꼬리표 바꾸기</summary>
              <p className="product-hint">비우면 회색 기본 제목을 써요. 제목에서 <code>*별표*</code> 사이 글자는 강조색으로 보여요.</p>
              {pageSectionLabels.map(([section, label]) => <div className="product-price-grid" key={section}>
                <Field name={`head_${section}_kicker`} title={`${label} · 작은 제목`} hint="" errors={activeErrors}>
                  {(props) => <input {...props} name={`head_${section}_kicker`} maxLength={80} placeholder={defaultHeadings[section].kicker} defaultValue={page?.headings?.[section]?.kicker} />}
                </Field>
                <Field name={`head_${section}_title`} title={`${label} · 제목`} hint="" errors={activeErrors}>
                  {(props) => <input {...props} name={`head_${section}_title`} maxLength={120} placeholder={defaultHeadings[section].title} defaultValue={page?.headings?.[section]?.title} />}
                </Field>
              </div>)}
              {([["hero", "첫 화면 사진"], ["closeup", "가까이 본 사진"], ["walk", "순서 옆 사진"]] as const).map(([key, label]) =>
                <Field key={key} name={`cap_${key}`} title={`${label} 꼬리표`} hint="사진 모서리의 작은 딱지예요. 예) 상품 데모 이미지. 비우면 안 붙여요." errors={activeErrors}>
                  {(props) => <input {...props} name={`cap_${key}`} maxLength={40} defaultValue={page?.captions?.[key]} />}
                </Field>)}
            </details>
          </section>
        </div>
        <div className="product-editor-column">
          <section className="product-panel">
            <h2>판매 상태</h2>
            <label className="product-visibility"><input type="checkbox" name="visible" checked={visible} disabled={product?.review_pending} onChange={(event) => setVisible(event.currentTarget.checked)} />
              <span>손님에게 공개</span><strong>{visible ? "공개" : "숨김"}</strong>
            </label>
            <p className="product-hint">{product?.review_pending ? "검수 대기 상품이에요. 저장하고 미리 본 뒤 노출해 주세요." : "숨김 상태에서는 로그인한 관리자만 미리 볼 수 있어요."}</p>
          </section>
          <section className="product-panel product-photo-panel">
            <h2>상품 사진</h2>
            <Field name="photos" title="사진 파일 선택" hint={`JPEG, PNG, WebP를 최대 ${photoLimit}장, 장당 4MB까지 올려요. 첫 사진이 대표 사진이에요.`} errors={activeErrors}>
              {(props) => <input {...props} type="file" multiple accept={photoTypes.join(",")} onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                clearPhotoErrors();
                if (photos.length + files.length > photoLimit) {
                  setPhotoNotice(`사진은 최대 ${photoLimit}장까지 추가할 수 있어요.`);
                  return;
                }
                setPhotos([...photos, ...files.map((file) => ({ src: "", alt: "", id: crypto.randomUUID(), file }))]);
              }} />}
            </Field>
            {photoNotice && <p className="product-error" role="alert">{photoNotice}</p>}
            {photos.length > 0 && <ol className="product-photo-list">
              {photos.map((photo, index) => <li key={photo.id}>
                <div className="product-photo-row">
                  <Thumbnail photo={photo} />
                  <div className="product-photo-info">
                    <strong>{index === 0 ? "1 · 대표 사진" : `${index + 1} · 추가 사진`}</strong>
                    {photo.file && <small>{photo.file.name}</small>}
                    <div className="product-photo-buttons">
                      <button type="button" aria-label={`${index + 1}번 사진 앞으로`} disabled={index === 0} onClick={() => movePhoto(index, -1)}>↑</button>
                      <button type="button" aria-label={`${index + 1}번 사진 뒤로`} disabled={index === photos.length - 1} onClick={() => movePhoto(index, 1)}>↓</button>
                      <button type="button" aria-label={`${index + 1}번 사진 제거`} onClick={() => {
                        clearPhotoErrors();
                        setPhotos(photos.filter(({ id }) => photo.id !== id));
                      }}>제거</button>
                    </div>
                  </div>
                </div>
                {photo.editable
                  ? <Field name={`photo-${index}`} title="사진 주소" hint="예) /photos/01-main.webp 또는 https://로 시작하는 사진 주소" errors={activeErrors}>
                    {(props) => <input {...props} value={photo.src} onChange={(event) => changePhoto(index, { src: event.currentTarget.value })} />}
                  </Field>
                  : activeErrors[`photo-${index}`] && <p className="product-error" role="alert">{activeErrors[`photo-${index}`]}</p>}
                <Field name={`alt-${index}`} title="사진 설명 (선택)" hint="사진을 볼 수 없는 손님을 위한 설명이에요. 예) 세이지 그린 텀블러 옆면" errors={activeErrors}>
                  {(props) => <input {...props} value={photo.alt} onChange={(event) => changePhoto(index, { alt: event.currentTarget.value })} />}
                </Field>
              </li>)}
            </ol>}
            <button type="button" className="product-secondary" disabled={photos.length >= photoLimit} onClick={() => {
              clearPhotoErrors();
              setPhotos([...photos, { id: crypto.randomUUID(), src: "", alt: "", editable: true }]);
            }}>사진 주소 추가</button>
          </section>
          <section className="product-panel product-photo-panel">
            <h2>상세 이미지</h2>
            <Field name="detailPhotos" title="상세 이미지 선택" hint="한 장에 4MB까지, 최대 60장을 추가할 수 있어요." errors={activeErrors}>
              {(props) => <input {...props} type="file" multiple accept={[...photoTypes, "image/gif", "image/avif"].join(",")} onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                if (detailPhotos.length + files.length > 60 || files.some((file) => !file.size || file.size > 4 * 1024 * 1024)) {
                  setDetailNotice("비어 있지 않은 4MB 이하 사진을 최대 60장까지 선택해 주세요.");
                  return;
                }
                setDetailNotice("");
                setDetailPhotos([...detailPhotos, ...files.map((file) => ({ file, src: "", alt: "", id: crypto.randomUUID() }))]);
              }} />}
            </Field>
            {detailNotice && <p className="product-error" role="alert">{detailNotice}</p>}
            {detailPhotos.length > 0 && <ol className="product-photo-list">
              {detailPhotos.map((photo, index) => <li key={photo.id}>
                <div className="product-photo-row">
                  <Thumbnail photo={photo} />
                  <div className="product-photo-info">
                    <strong>{index + 1}번 상세 이미지</strong>
                    <div className="product-photo-buttons">
                      {[-1, 1].map((step) => <button key={step} type="button" disabled={index + step < 0 || index + step >= detailPhotos.length}
                        aria-label={`${index + 1}번 상세 이미지 ${step < 0 ? "앞으로" : "뒤로"}`} onClick={() => {
                          const next = [...detailPhotos];
                          [next[index], next[index + step]] = [next[index + step], next[index]];
                          setDetailPhotos(next);
                        }}>{step < 0 ? "↑" : "↓"}</button>)}
                      <button type="button" onClick={() => setDetailPhotos(detailPhotos.filter(({ id }) => id !== photo.id))}>제거</button>
                    </div>
                  </div>
                </div>
                <Field name={`detail-alt-${index}`} title="사진 설명 (선택)" hint="사진을 볼 수 없는 손님을 위한 설명이에요." errors={activeErrors}>
                  {(props) => <input {...props} value={photo.alt} maxLength={160} onChange={(event) => {
                    const alt = event.currentTarget.value;
                    setDetailPhotos(detailPhotos.map((entry) => entry.id === photo.id ? { ...entry, alt } : entry));
                  }} />}
                </Field>
              </li>)}
            </ol>}
          </section>
          <section className="product-panel">
            <h2>출처</h2>
            <Field name="source_url" title="출처 URL (선택)" hint="관리자 장부에 남길 판매처 주소예요. 예) https://example.com/item" errors={activeErrors}>
              {(props) => <input {...props} name="source_url" inputMode="url" defaultValue={product?.source_url} />}
            </Field>
            {product?.source_original && <dl className="product-source">
              <div><dt>판매처</dt><dd>{product.import_source || "출처 URL 참고"}</dd></div>
              <div><dt>가져온 시각</dt><dd>{product.imported_at ? new Date(product.imported_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "기록 없음"}</dd></div>
              <div><dt>원래 이름</dt><dd>{product.source_original.name}</dd></div>
              <div><dt>정가</dt><dd>{won(product.source_original.price)}</dd></div>
              <div><dt>할인가</dt><dd>{product.source_original.salePrice == null ? "없음" : won(product.source_original.salePrice)}</dd></div>
              <div><dt>분류</dt><dd>{product.source_original.category.join(" › ") || "미확인"}</dd></div>
              <div><dt>옵션</dt><dd>{product.source_original.options.join(", ") || "선택 옵션 없음"}</dd></div>
              <div><dt>판매처 품절</dt><dd>{product.source_sold_out ? "품절" : "표시 없음"}</dd></div>
            </dl>}
          </section>
        </div>
      </div>
      <div className="product-submit">
        <div aria-live="polite">
          {result.message && <p className="product-error">{result.message}</p>}
          {!result.message && Object.keys(activeErrors).length > 0 && <p className="product-error">표시된 칸을 확인해 주세요.</p>}
        </div>
        <button type="submit">{pending ? "저장 중…" : product ? "변경 내용 저장" : "상품 등록하기"}</button>
      </div>
    </fieldset>
  </form>;
}
