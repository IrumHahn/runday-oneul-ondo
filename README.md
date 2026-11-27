# 오늘온도 — 실행DAY 완성 예시 가게 (두 번째)

실행DAY 「AI로 내 쇼핑몰 열기」 가이드를 처음부터 끝까지 따라 만든 **완성된 가게**예요.
진도가 밀렸거나 중간에 꼬였다면, 이 가게를 받아서 **내 상품·내 브랜드로 바꿔** 이어 가면 돼요.

- 구경하기: https://oneul-ondo.vercel.app
- 통째로 받기(zip): https://github.com/IrumHahn/runday-oneul-ondo/archive/refs/heads/main.zip

완성 예시 가게는 세 곳이에요. 기능은 같고 **모양만 달라요.** 내 상품에 더 어울리는 쪽을 고르세요.

| 예시 가게 | 분위기 | 받는 곳 |
| --- | --- | --- |
| **오늘온도** (이 가게) | 크림색 종이 위 먹색 글씨, 조용한 매거진 느낌. 리빙·식품·문구처럼 차분한 상품 | https://github.com/IrumHahn/runday-oneul-ondo |
| 빗발상회 | 노란색이 또렷한 밝고 귀여운 느낌. 반려동물·키즈·잡화처럼 발랄한 상품 | https://github.com/IrumHahn/runday-my-shop |
| 뽀근 | 카테고리·배너·상품 목록이 있는 한국형 쇼핑몰. 상품이 여러 개일 때 | https://github.com/IrumHahn/runday-ppogeun |

## 들어 있는 것

| 가이드 | 이 가게에 있는 것 |
| --- | --- |
| 2장 브랜드 | `brand.md`, `DESIGN.md`, 로고·파비콘·공유 이미지 |
| 3장 손님 화면 | 첫 화면, 상품 상세(긴 상세페이지), 장바구니, 주문서, 주문 조회 |
| 3장 관리자 | `/admin` — 대시보드, 상품, 재고, 주문·배송, 문의함 |
| 4장 결제 | 토스페이먼츠 결제창 → 승인 → 주문 확정 → 재고 줄이기 |
| 5장 AI 직원 | 챗봇(자주 묻는 질문 + AI 답변), 판매처 상품 가져오기, Codex 운영 명령 |
| 6장 블로그 | 블로그·매거진, 사이트맵, 메타 광고 픽셀 자리 |

사진과 문구는 **예시**(AI로 만든 텀블러)예요. 그대로 팔지 말고 내 것으로 바꿔 쓰세요.
예시 상품 설명은 `photos/description.txt`에 있어요(가이드에서 내가 쓰는 `photos/설명.txt`와 같은 역할이에요).

---

## ① 통째로 받아서 내 가게로 바꾸기 — 진도가 밀렸을 때

바탕화면 `my-shop` 폴더를 Codex로 열고, 아래 글을 **통째로** 붙여넣으세요.
받아서 바꾸는 데 10분쯤 걸려요. 그동안 Codex가 물어보는 것에만 답하면 돼요.
(`my-shop` 폴더가 아직 없다면 새로 만들고, 그 안에 `photos` 폴더를 만들어 내 상품 사진과 `설명.txt`를 먼저 넣어요.)

```text
진도가 밀려서, 완성된 예시 가게를 받아 내 가게로 바꾸려고 해. 아래 순서대로 끝까지 해 줘.

1. 먼저 이 폴더에서 내 것을 지켜 줘.
   - 그대로 둘 것: photos/, brand.md, brand/, DESIGN.md, .env.local, .vercel/
   - 그 밖에 지금까지 만든 파일은 지우지 말고 `_내가-만들던-것/` 폴더로 옮겨 줘. (node_modules, .next 는 옮기지 말고 그냥 둬도 돼)
   - 다만 내 brand.md·DESIGN.md·brand/ 는 예시 것으로 덮어쓰이지 않게 먼저 `_내가-만들던-것/` 에도 한 벌 복사해 둬.

2. 완성 예시 가게를 받아서 이 폴더에 풀어 줘.
   - 주소: https://github.com/IrumHahn/runday-oneul-ondo
   - git 이 안 되면 zip 으로 받아: https://github.com/IrumHahn/runday-oneul-ondo/archive/refs/heads/main.zip
   - 1번에서 지킨 내 파일(photos/ 안의 내 사진, brand.md, brand/, DESIGN.md, .env.local, .vercel/)은 예시 파일로 덮어쓰지 마.
     photos/ 에 내 사진이 있으면 예시 텀블러 사진은 넣지 마.

3. 받은 폴더의 REBRAND.md 를 읽고, 그 순서대로 예시 가게(오늘온도·텀블러) 내용을 전부 내 가게로 바꿔 줘.
   - 사실은 내 brand.md, photos/설명.txt, 내 사진에서만 가져와. 가격·소재·배송 조건을 지어내지 마.
   - brand.md 가 없으면 내 사진과 설명.txt 를 보고, 꼭 필요한 것만 5개 이내로 물어본 뒤 brand.md 를 써 줘.
   - 화면 구성과 기능은 그대로 두고, 문구·사진·색·서체·로고만 내 것으로 바꿔.

4. 확인해 줘.
   - REBRAND.md 맨 아래의 grep 확인에서 예시 가게 글자가 남지 않았는지
   - npm install → npm run build 가 오류 없이 끝나는지
   - npm run dev 로 띄워서 첫 화면·상품 상세·장바구니·/admin 이 열리는지, 깨진 사진이 없는지

5. 끝나면 열어 볼 주소와 함께 "바꾼 것 / 자료가 없어 비워 둔 것 / 다음에 내가 할 일"을 쉬운 말로 알려 줘.
   비밀번호·DB 주소·토큰은 화면에 보여 주지 마. 장부(DB)에 이미 다른 표가 있어서 막히면 지우지 말고 나에게 먼저 알려 줘.
```

### 받은 다음에는 "연결"만 하면 돼요

가게는 이미 다 만들어져 있어요. 가이드의 **"만들어 줘" 글은 건너뛰고**, 아래 연결만 순서대로 하세요.

| 순서 | 가이드에서 볼 곳 | 할 일 |
| --- | --- | --- |
| 1 | 3장 손님 화면 · 3단계 | 처음으로 인터넷에 올리기 (`npx vercel --prod --yes`) |
| 2 | 3장 관리자 · 2단계 | Vercel 화면에서 가게 장부(Neon)·사진 창고(Blob)·관리자 비밀번호 연결 → 「연결 후 Codex에게」 글 붙여넣기 |
| 3 | 3장 관리자 · 3단계 | `/admin`에 들어가 내 상품 확인·등록 |
| 4 | 4장 결제 · 3단계 | 연습 결제 1번 (열쇠를 안 넣어도 연습용 열쇠로 돌아가요) |
| 5 | 5장 AI 직원 | Vercel AI Gateway 켜기 → 챗봇에게 질문해 보기. 못 켰어도 '자주 묻는 질문' 모드로 서 있어요 |
| 6 | 7장 제출 | 주소 제출. **열리는 주소 + 연습 결제 1번**이면 제출할 수 있어요 |

이미 Vercel에 올려 둔 주소가 있었다면(`.vercel/` 폴더가 남아 있다면) 같은 주소로 다시 올라가요.

---

## ② 한 부분만 가져오기 — 내 가게는 살리고 막힌 곳만

내가 만든 가게는 그대로 두고, 막힌 기능만 이 가게에서 배워 오게 할 수 있어요. `〈 〉` 안만 골라서 붙여넣으세요.

```text
내 가게에서 〈결제 / 관리자 화면 / 챗봇 / 블로그 / 장바구니〉 가 잘 안 돼.
https://github.com/IrumHahn/runday-oneul-ondo 는 같은 가이드로 만든 완성 가게야.
이 저장소를 임시 폴더에 받아서 그 부분이 어떻게 만들어졌는지 읽고, 내 가게에 같은 방식으로 붙여 줘.
내 디자인·내 상품·내 브랜드 문구는 그대로 두고, 필요한 파일만 가져와.
끝나면 npm run build 가 통과하는지 확인하고, 무엇을 가져왔는지 쉬운 말로 알려 줘.
```

어디를 보면 되는지:

| 기능 | 볼 곳 |
| --- | --- |
| 결제 | `lib/toss.ts`, `lib/toss-orders.ts`, `components/toss-payment-widget.tsx`, `app/api/checkout/` |
| 관리자 | `app/(backoffice)/admin/`, `lib/ledger.mjs`, `db/` |
| 챗봇 | `lib/chat.ts`, `lib/chat-policy.ts`, `components/support-chat.tsx`, `app/api/support/` |
| 블로그 | `app/(shop)/blog/`, `lib/blog.ts`, `lib/posts.mjs`, `data/magazine-posts.json` |
| 가게 장부 | `db/schema.sql`, `scripts/db-setup.mjs`, `lib/db.mjs` |

---

## ③ 그냥 띄워서 구경하기

```bash
git clone https://github.com/IrumHahn/runday-oneul-ondo.git
cd runday-oneul-ondo
npm install
npm run dev
```

http://localhost:3000 을 열면 돼요. 아무 연결 없이도 견본 상품으로 가게가 열려요(주문·문의만 저장되지 않아요).

---

## 금고에 넣는 값 (환경변수)

이름은 `.env.example`에 적어 두었어요. 진짜 값은 Vercel 화면에서 연결하고 `npx vercel env pull .env.local`로 받아 오세요.

| 이름 | 무엇 | 없으면 |
| --- | --- | --- |
| `DATABASE_URL` | 가게 장부(Neon) | 견본 상품만 보이고 주문·문의가 저장되지 않아요 |
| `BLOB_READ_WRITE_TOKEN` | 사진 창고(Vercel Blob, Public) | 관리자에서 사진을 올릴 수 없어요 |
| `ADMIN_PASSWORD` | 관리자 비밀번호 | `/admin`에 들어갈 수 없어요 |
| `NEXT_PUBLIC_TOSS_CLIENT_KEY` · `TOSS_SECRET_KEY` | 토스 열쇠 한 쌍 | 토스 문서용 연습 열쇠로 돌아가요 |
| `SITE_URL` | 내 가게 주소(선택) | Vercel 대표 주소를 써요 |
| `NEXT_PUBLIC_META_PIXEL_ID` | 메타 픽셀(선택) | 메타로 아무것도 보내지 않아요 |

챗봇의 AI 답변은 Vercel에 올린 뒤 AI Gateway를 켜면 따로 열쇠 없이 돌아가요.

## 꼭 지켜 주세요

- `.env.local`, 비밀번호, DB 주소, 토큰은 깃허브·단톡방·화면 캡처에 올리지 않아요.
- 예시 사진과 문구는 연습용이에요. 내 가게를 열 때는 내 사진과 내 문구로 바꿔요.
- 진짜 결제로 바꾸려면 토스페이먼츠 계약이 필요해요(가이드 맨 뒤 「진짜 결제로 바꾸기」).

## 자주 쓰는 명령

| 하고 싶은 일 | 명령 |
| --- | --- |
| 내 컴퓨터에서 열기 | `npm run dev` |
| 올리기 전에 검사 | `npm run build` |
| 장부에 표와 상품 넣기 | `npm run db:setup` |
| 인터넷에 올리기 | `npx vercel --prod --yes` |
| 주문·재고·문의 보기 | `npm run ops -- 도움말` |
