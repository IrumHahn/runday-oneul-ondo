# My Shop

손님 화면을 수정할 때는 먼저 `DESIGN.md`를 읽는다. 브랜드 문구·로고·상품 사실은 `brand.md`를 기준으로 삼는다.

## 가게 장부와 관리자

- 이 폴더는 예시 가게 「오늘온도」(스테인리스 텀블러)에서 출발했다. 내 가게로 바꾸는 중이면 `REBRAND.md`의 순서를 따른다. 운영 프로젝트와 대표 주소는 `.vercel/project.json`과 Vercel의 프로젝트·대표 도메인에서 확인한 뒤 연결한다. 공유 미리보기의 주소는 `SITE_URL`을 지정하면 그 값을 쓰고, 비어 있으면 Vercel 대표 도메인을 쓴다.
- 서버 함수 지역은 `vercel.json`의 `regions: ["sin1"]`(싱가포르)로 Neon 장부(ap-southeast-1)와 맞춘다. 기본값 미국 동부(iad1)로 돌아가면 쿼리마다 태평양을 왕복해 관리자가 크게 느려진다. 장부 지역을 옮기면 이 값도 같이 바꾼다.
- 대상 Vercel 프로젝트에 Neon과 공개(Public) Vercel Blob을 연결한다. Neon의 Postgres URL은 `DATABASE_URL`, Blob 쓰기 토큰은 `BLOB_READ_WRITE_TOKEN`, 관리자 비밀번호는 `ADMIN_PASSWORD`로 설정한다. 로컬에서는 프로젝트의 `.env.local` 또는 실행 환경에서 같은 이름을 사용한다.
- `npm run db:setup`으로 `db/schema.sql` 초기 마이그레이션과 `data/seed.json` 시드를 적용한다. 기존 상품 설정과 재고는 재실행해도 덮어쓰지 않는다. 시드 사진은 기존 `/photos/*.webp` 경로를 쓴다. 운영과 개발 장부의 연결 대상을 확인한 뒤 실행한다.
- 장부 연결 없이 개발 서버를 실행하면 손님은 시드 상품을 볼 수 있다. 주문·문의는 저장되지 않으며 화면에 준비 중 안내를 표시한다. 연결 후에는 주문이 결제대기로 접수되고 토스 승인 완료 시 옵션 재고가 차감된다.
- `npm run dev`로 로컬에서 확인한다. `/admin`은 비밀번호 로그인 후 대시보드, 상품, 재고, 주문·배송, CS 문의함을 연다. 상품 사진은 최대 4MB의 JPEG·PNG·WebP를 업로드하거나 기존 사진 경로를 사용한다.
- 토스 결제위젯은 서버의 `lib/toss.ts`에서 `NEXT_PUBLIC_TOSS_CLIENT_KEY`와 `TOSS_SECRET_KEY`를 한 쌍으로 선택한다. 어느 하나가 없으면 문서용 테스트 키 쌍을 쓴다. 즉시 승인 결제수단을 지원한다.
- 토스 주문의 결제완료는 승인 API에서 자동 기록한다. 취소는 주문 상세의 ‘결제 취소’ 확인창을 거쳐 토스에 요청한다. 수동 장부 주문은 결제를 실제로 확인한 뒤 `paid`를 기록한다. 배송은 `preparing` → `shipped` → `delivered`로 진행하고 배송중 전에는 택배사와 송장번호를 입력한다. 취소·환불 입력은 장부 상태를 바꾼다. 배송 전 취소·환불은 재고를 돌려놓는다. CS 답변은 장부에 저장된다.
- 실제 상품 삭제, 주문 취소·환불, 대량 변경은 **반드시 사장님에게 먼저 확인받는다.** 운영 명령의 `--confirm`은 확인을 받은 후에만 붙인다. 상품 삭제는 판매와 관리 목록에서 제외하고 주문 이력을 보존한다.
- 비밀번호, 전체 DB 연결 문자열, Blob 토큰 등은 로그·답변·스크린샷·파일에 출력하지 않는다. 주문과 문의 목록에는 고객 연락처와 주소가 포함될 수 있으므로 외부 공유 시 필요한 항목만 남긴다.
- 첫 화면은 시드에 있는 대표 텀블러 상품(`daily-tumbler`)을 사용한다. 일반 신규 상품은 상품 목록과 상세 경로에서 노출된다. 고객 화면을 수정할 때는 `DESIGN.md`를 먼저 읽는다.

## 운영 명령

| 작업 | 명령 |
| --- | --- |
| 전체 도움말 | `npm run ops -- 도움말` |
| 오늘 주문·결제 매출·대기 CS·재고 경고 | `npm run ops -- dashboard` |
| 상품 목록 | `npm run ops -- products list` |
| 상품 등록 | `npm run ops -- products add 상품.json` |
| 상품 수정 | `npm run ops -- products edit 슬러그 변경.json` |
| 상품 숨김·노출 | `npm run ops -- products hide 슬러그` / `npm run ops -- products show 슬러그` |
| 상품 삭제 | 사장님 확인 후 `npm run ops -- products delete 슬러그 --confirm` |
| 옵션 재고 변경 | `npm run ops -- stock set 슬러그 옵션코드 재고수` |
| 주문 목록 | `npm run ops -- orders list` |
| 결제완료·배송준비·배송완료 | `npm run ops -- orders update 주문번호 --status paid` (상태에 따라 `preparing`, `delivered`) |
| 배송중·택배사·송장 등록 | `npm run ops -- orders update 주문번호 --status shipped --carrier "택배사" --tracking 송장번호` |
| 송장만 수정 | `npm run ops -- orders update 주문번호 --tracking 송장번호` |
| 취소·환불 | 사장님 확인 후 `npm run ops -- orders update 주문번호 --status cancelled --confirm` (환불은 `refunded`) |
| 문의 목록 | `npm run ops -- inquiries list` |
| 답변 저장 | `npm run ops -- inquiries reply 문의번호 "답변"` (대기로 남기려면 `--status pending`) |

상품 JSON에는 `slug`, `name`, `description`, `price`, `sale_price`(선택), `visible`(기본 숨김), `source_url`(선택), `options`, `cover`를 쓴다. 옵션은 `[{"id":"sage","label":"세이지 그린","stock":10}]`, 사진은 `{"src":"/photos/01-main.webp","alt":"세이지 그린 470ml 텀블러"}` 형식이다. 등록·수정 명령에 `--image 사진경로`를 붙이면 Blob에 올려 대표 사진으로 사용한다. 수정 JSON에는 바꿀 필드만 넣을 수 있으며, 기존 옵션 재고는 `stock set`으로 수정한다.

## 판매처 상품 가져오기

- Aside 브라우저를 켠 뒤 `npm run import -- --list "판매처 목록 주소" --max 2`로 목록 앞에서부터 읽는다. 보안 확인이나 로그인이 나오면 사용자에게 알려 주고, 사용자가 직접 처리한다. 이미 열어 둔 상품 탭은 `npm run import`로 읽는다.
- 원본 수집 결과는 `imports/latest.json`과 날짜별 폴더에 저장된다. 판매처 혜택·광고·후기를 제외하고 우리 가게에서 쓸 문구와 사진을 검토한다.
- 등록용 `products.json`은 `items` 배열로 준비한다. 기존 상품 JSON 필드에 `intro`, `points`(최대 3개), `specs`(각각 `label`, `value`), `category`, `photos`, `detail_images`, `import_source`, `imported_at`, `source_sold_out`, `source_original`을 넣는다. 사진은 각 항목에 등록 JSON 기준 `file` 상대 경로와 `alt`를 넣는다. `source_original`에는 `name`, `price`, `salePrice`(없으면 `null`), `category`와 `options`(문자열 배열), `stock`을 기록한다. 단품은 `options: []`와 `stock`을 쓴다.
- 대상 장부와 공개 Blob 연결을 확인한 뒤 `npm run db:setup`과 `npm run ops -- 상품가져오기 products.json`을 실행한다. 신규 상품은 숨김·검수 대기로 들어간다. 같은 출처로 다시 실행하면 가격·할인가·원본 품절·사진·원본 값만 갱신한다. 장부에 있는 옵션 재고는 관리자 재고 화면에서 관리한다.
- 가져오기만 하면 상세는 판매처 통이미지를 늘어놓은 기본 틀이다. 노출 전에 「긴 상세페이지」를 반드시 쓴다(판매처 상세 이미지에서 사실을 읽고, 사진은 판매처 글씨가 없는 부분만 잘라 올린다).
- 관리자 상품 목록에서 「검수 대기만 보기」와 「미리보기」로 확인한다. 검수가 끝나면 관리자가 「검수 끝 · 노출하기」를 선택한다.

## 긴 상세페이지 (스토리형 PDP)

- 긴 상세는 장부 `products.shop_detail.page`에 저장된다. 장부가 연결돼 있으면 **장부가 유일한 원본**이고, `data/product-details.ts`는 장부 없이 띄울 때의 기본값이자 마이그레이션 `007_product_pages`(대표 텀블러 상세를 장부로 옮김, 이미 `page`가 있으면 건너뜀)의 출처다.
- 관리자 › 상품 수정 › 「긴 상세페이지」에서 첫 문장·사진·이야기·가까이 보기·처음 쓰는 순서·맞는 분/안 맞는 분·두 장면·구성·질문·약속·배송, 섹션 제목(`*강조*`)과 사진 꼬리표를 고친다. 목록형 칸은 한 줄에 하나, 짝 칸은 `이름 | 설명`, 사진 칸은 `사진 주소 | 설명`이다. 「첫 문장」을 비우면 긴 상세를 끄고 기본 상세로 돌아간다. 빈 섹션은 화면에 나오지 않는다.
- 가져온 상품은 판매처 사실(사양·치수·중량)만 쓰고 `brand.md` 기준을 지킨다. 판매처 상품 재가져오기는 `detailImages`만 갱신하므로 직접 쓴 긴 상세는 보존된다.

## 블로그

- 글은 장부의 `posts`에 저장한다. 관리자 › 블로그에서 쓰기·수정과 초안/발행 상태를 관리한다. 발행하려면 공개 관련 상품, 요약, 첫 문단부터 답을 주는 본문, FAQ 세 개가 필요하다.
- `npm run ops -- post add 파일.json`으로 초안을 추가한다. JSON 필드는 `slug`, `title`, `description`, `body`, `product_slug`, `faq`이고, FAQ 각 항목은 `question`과 `answer`를 쓴다. 본문은 빈 줄로 문단을 나누고 `## `로 소제목을 시작한다.
- 공개 목록·홈·사이트맵·llms.txt는 발행된 글을 장부에서 읽는다. 첫 글의 원고는 `data/blog-drafts/`에 있다.

## 메타 광고

- `NEXT_PUBLIC_META_PIXEL_ID`에 메타 픽셀 ID를 넣고 다시 빌드·배포하면 상품 상세 보기, 장바구니 담기, 결제 시작, 결제 완료 이벤트가 켜진다. 값이 비어 있으면 메타에 아무 요청도 보내지 않는다.
- `/api/feed`는 공개 상품의 ID(슬러그), 이름, 설명, 판매가(KRW), 재고 상태, 대표 이미지와 상품 주소를 CSV로 내려준다. 피드의 ID와 픽셀의 상품 ID는 같다. 피드는 주소로 요청할 때 제공되며 자동 전송은 없다.
