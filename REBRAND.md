# 내 가게로 바꾸기 (Codex가 읽는 작업 순서)

이 가게는 예시 가게 「오늘온도」(세이지 그린 스테인리스 텀블러 한 가지)로 채워져 있다.
아래 순서대로 예시 내용을 **사용자의 가게**로 바꾼다. 화면 구성과 기능(장바구니·주문·관리자·결제·챗봇·블로그)은 그대로 둔다.

## 지킬 것

- 사실은 사용자의 `brand.md`, `photos/설명.txt`, `photos/`의 사진에서만 가져온다. 가격·소재·치수·배송·교환 조건을 지어내지 않는다. 자료에 없는 것은 그 줄을 빼거나, 꼭 필요한 한두 가지만 사용자에게 묻는다.
- `brand.md`가 없으면 사진과 `설명.txt`를 먼저 보고, 가게 이름·한 줄 약속·말투·대표 색 정도만 짧게 물어 `brand.md`를 새로 쓴다. 질문은 5개를 넘기지 않는다.
- 사용자의 `photos/`, `brand.md`, `brand/`, `DESIGN.md`, `.env.local`, `.vercel/`은 지우거나 덮어쓰지 않는다.
- 사용자의 `DESIGN.md`가 있으면 색·서체·로고는 그 기준으로 바꾼다. 없으면 이 폴더의 `DESIGN.md`(크림 종이 + 먹색 글씨 + 세리프 이탤릭 숫자)를 쓰되 색과 이름만 사용자의 브랜드로 고친다. 화면 뼈대(섹션 순서·간격·반응형)는 건드리지 않는다.
- 비밀번호·DB 주소·토큰은 화면이나 파일에 출력하지 않는다.
- 운영 장부(DB)에 이미 다른 표가 있으면 `npm run db:setup`이 멈춘다. 이때 표를 마음대로 지우지 말고 사용자에게 상황을 알린다.

## brand.md 에 꼭 있어야 하는 구역 (없으면 상담창이 깨진다)

챗봇은 실행할 때 `brand.md`를 읽는다(`lib/chat-policy.ts`). 사용자의 `brand.md`에 아래 네 구역이 **같은 제목·같은 형식**으로 없으면, 사용자가 쓴 내용은 그대로 두고 맨 아래에 덧붙인다. 형식은 예시 가게의 `brand.example.md`를 본뜨고, 내용은 사용자의 상품·말투로 쓴다.

- `## 말투 규칙` — 자유로운 글.
- `## 배송·교환·환불 정책` — `| 항목 | 내용 |` 표. 항목 이름은 `배송비`, `배송 기간`, `단순 변심 반품`, `오배송·설명과 다른 상품 등`, `단순 변심 반품 제한`, `환불 처리`, `교환`. 근거가 없는 줄은 뺀다(빠진 항목은 챗봇이 답하지 않고 문의로 넘긴다).
- `## 내 상품만의 사실 5개` — `1.`~`5.` 번호 목록.
- `## AI 상담원` — `- 이름: 값` 꼴의 목록. 꼭 있어야 하는 줄: `이름`, `성격`, `말투`, `소개`, `첫 인사`, `배송`, `교환·환불`, `이 상품이 나에게 맞을까`, `주문 조회`, `문의 연결`, `문의 접수`, `세트 구성`, `쓰임에 맞을 때`, `용도가 다를 때`, `맞춤 판단이 어려울 때`, `상품 가격`, `상품 재고`, `상품 옵션 없음`, `주문 상태`. 문장 안의 `{name}`·`{price}`·`{stock}`·`{payment}`·`{shipping}` 중괄호는 그대로 둔다.

다 쓴 뒤 아래로 확인한다. 아무것도 나오지 않아야 한다.

```bash
for h in "## 말투 규칙" "## 배송·교환·환불 정책" "## 내 상품만의 사실 5개" "## AI 상담원"; do grep -qxF "$h" brand.md || echo "brand.md 에 구역이 없음: $h"; done
for k in "이름" "성격" "말투" "소개" "첫 인사" "배송" "교환·환불" "이 상품이 나에게 맞을까" "주문 조회" "문의 연결" "문의 접수" "세트 구성" "쓰임에 맞을 때" "용도가 다를 때" "맞춤 판단이 어려울 때" "상품 가격" "상품 재고" "상품 옵션 없음" "주문 상태"; do grep -q "^- $k: ." brand.md || echo "brand.md 「AI 상담원」에 줄이 없음: $k"; done
```

## 순서

1. **가게 이름과 약속** — `lib/brand.ts`의 `name`, `englishName`, `promise`, `description`, `purchaseLabel`, `soldOut`.
2. **상품과 사진** — `data/seed.json`(상품 배열)을 사용자의 상품으로 바꾼다(`slug`는 영문 소문자와 `-`, `price`는 숫자, `options`마다 `id`·`label`·`stock`). 사용자의 `photos/` 사진을 `public/photos/`에 WebP(긴 변 1600px 안팎)로 넣고 `cover`·`wearing`·`mood`·`highlights`·`features[].photo`의 `src`와 `alt`를 맞춘다. 사진이 모자라면 같은 사진을 다시 쓰지 말고 그 칸을 줄인다. 예시 텀블러 사진(`public/photos/0*.webp`, `photos/0*.jpg`)과 예시 설명(`photos/description.txt`)은 `_예시-오늘온도/` 폴더로 옮긴다.
3. **대표 상품 슬러그** — 코드에 예시 슬러그 `daily-tumbler`가 직접 적혀 있다. `grep -rn "daily-tumbler\|mainSlug" app components lib scripts data`로 찾아 새 대표 상품 슬러그로 바꾼다. 특히 `lib/chat.ts`(`mainSlug`), `scripts/db-setup.mjs`(두 군데), `data/product-details.ts`(키), `data/magazine-posts.json`(`product_slug`).
4. **첫 화면** — `app/(shop)/page.tsx`의 모든 문구(머리말·숫자 세 칸·이야기·사양·구성·질문·배송)를 사용자의 브랜드 말투로 다시 쓴다. `components/use-picker.tsx`의 "어디에 쓰나요" 질문과 답도 사용자의 상품에 맞게 바꾸거나, 근거가 없으면 그 구역을 뺀다.
5. **긴 상세페이지** — `data/product-details.ts`를 사용자의 상품 이야기로 바꾼다. 근거가 없는 섹션은 비운다(빈 섹션은 화면에 나오지 않는다). `components/long-product.tsx`의 분류 꼬리표(`"Tumbler · 470ml"`)도 바꾼다.
6. **담기·주문 문구** — `components/purchase.tsx`("텀블러 1개 + 뚜껑 1개"), `components/store.tsx`(맨 위 띠·바닥글), `components/order-receipt.tsx`, `components/support-chat.tsx`, `lib/cart.ts`, `app/(shop)/checkout/`, `app/(shop)/orders/`, `app/(shop)/policy/page.tsx`.
7. **챗봇** — 이름·인사·말투·정책 답변은 코드가 아니라 `brand.md`에서 온다(위 「꼭 있어야 하는 구역」). 그 밖에 `lib/chat-policy.ts`의 정책·확인된 사실·말투, `data/chat-knowledge-drafts.json`의 질문·답, `lib/chat.ts`의 텀블러 전용 규칙(구성 질문 정규식 `setContentsQuestion`, "세이지 그린 데일리 텀블러" 안내문)을 사용자의 상품에 맞게 바꾸거나 일반 문구로 줄인다. `scripts/db-setup.mjs`의 `drafts.slice(2, 7)` 같은 예시 전용 분기도 새 초안 개수에 맞춘다. 첫 화면과 `use-picker.tsx`에는 챗봇 이름(예시는 「온이」)이 글자로 적혀 있으니 새 이름으로 바꾼다.
8. **검색·공유** — `lib/seo.ts`의 공유 제목·설명·이미지 설명(`standardImage.alt`, `blogDescription`, 페이지별 설명), `app/(shop)/layout.tsx`·`app/(backoffice)/layout.tsx`·`app/(product-preview)/layout.tsx`의 메타 문구.
9. **블로그·매거진** — `data/magazine-posts.json`, `data/blog-replacements.json`, `lib/magazine.mjs`의 `magazineName`(예시는 「아침의 온도」), `app/(shop)/blog/page.tsx`의 머리말. 사용자의 상품으로 다시 쓸 근거가 부족하면 글 수를 줄여 1~2편만 남긴다. 슬러그도 내용에 맞게 바꾼다. 글 공유 그림을 그리는 `app/magazine-image/[key]/route.tsx`의 워드마크("Oneul Ondo")·꼬리표("470 ml")도 바꾼다.
10. **로고·파비콘·공유 이미지** — `components/store.tsx`의 `BrandLogo`, `brand/symbol.svg`, `public/favicon.svg`·`favicon.ico`·`favicon-32.png`·`apple-touch-icon.png`, `public/og.png`(1200×630, 가게 이름과 한 줄 약속)를 사용자의 브랜드로 새로 만든다.
11. **색과 서체** — `app/(shop)/globals.css`의 색 변수·서체, `app/(shop)/support-chat.css`, `app/(backoffice)/admin.css`의 브랜드 색. 공유 그림용 글꼴은 `assets/fonts/`에 있다(모두 OFL, 그대로 써도 된다).
12. **남은 이름** — `package.json`의 `name`(`oneul-ondo`), `scripts/ops.mjs`의 도움말 제목과 예시 문구, `app/(backoffice)/admin/product-editor.tsx`의 입력 칸 예시("오늘온도 데일리 텀블러 470ml", "텀블러"), `AGENTS.md`의 첫 항목과 예시 문구, 예시 `brand.md`(사용자 것이 없을 때만 새로 쓴다). 다 끝나면 `brand.example.md`를 `_예시-오늘온도/`로 옮긴다.

## 끝났는지 확인

```bash
grep -rnE "오늘온도|Oneul Ondo|oneul-ondo|텀블러|세이지|아침의 온도|온이|daily-tumbler" \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=_예시-오늘온도 \
  --exclude-dir=_내가-만들던-것 --exclude=REBRAND.md --exclude=README.md --exclude=package-lock.json .
```

- 위 명령이 한 줄도 내놓지 않아야 한다(사용자의 가게가 실제로 텀블러를 팔면 그 단어는 남아도 된다).
- `npm install` → `npm run build`가 오류 없이 끝난다.
- `npm run dev`로 띄워 첫 화면, 상품 상세, 장바구니, `/blog`, `/admin` 로그인 화면이 열리는지 본다. 깨진 사진이 없어야 한다.
- 장부가 연결돼 있으면(`.env.local`에 `DATABASE_URL`) `npm run db:setup`으로 표와 상품을 넣는다. 연결 전이면 건너뛴다.

끝나면 사용자에게 **바꾼 것, 자료가 없어 비워 둔 것, 다음에 할 일(배포·장부 연결·연습 결제)**을 쉬운 말로 알려 준다.
