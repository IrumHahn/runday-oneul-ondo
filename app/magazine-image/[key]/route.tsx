import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { ImageResponse } from "next/og";
import { getPublishedPost } from "../../../lib/blog";
import { defaultMagazineCategory, magazineCover, magazineName, postPhoto, shopCover } from "../../../lib/magazine.mjs";
import { blogDescription, homeShareTitle, magazineShareTitle } from "../../../lib/seo";

export const runtime = "nodejs";

const fontFile = (name: string) => readFile(join(process.cwd(), "assets/fonts", name));
const bg = "#F4F0EA";
const ink = "#1D1814";
const ink2 = "#3B332C";
const mute = "#857A70";
const acc = "#A65A2A";
const line = "rgba(29,24,20,.16)";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const post = key.startsWith("post-") ? await getPublishedPost(key.slice(5)) : undefined;
  const cover = key === "home" ? {
    title: homeShareTitle, category: "470ml · 세이지 그린", description: "텀블러 1개 + 뚜껑 1개, 무료배송.", photo: shopCover,
  } : key === "index" ? {
    title: magazineShareTitle, category: magazineName, description: blogDescription, photo: magazineCover,
  } : post ? {
    title: post.title, category: post.category || defaultMagazineCategory, description: "", photo: postPhoto(post),
  } : null;
  if (!cover) return new Response(null, { status: 404 });

  const file = basename(cover.photo.src).replace(/\.(webp|png)$/, ".jpg");
  const [semi, regular, serif, photo] = await Promise.all([
    fontFile("Pretendard-SemiBold.otf"),
    fontFile("Pretendard-Regular.otf"),
    fontFile("InstrumentSerif-Italic.ttf"),
    readFile(join(process.cwd(), "photos", file)),
  ]);
  const titleSize = cover.title.length <= 20 ? 64 : cover.title.length <= 34 ? 54 : cover.title.length <= 60 ? 44 : 32;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: bg, color: ink, fontFamily: "Pretendard" }}>
      <div style={{ display: "flex", flex: 1, minWidth: 0, flexDirection: "column", justifyContent: "space-between", padding: "56px 56px 52px 64px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, backgroundImage: "radial-gradient(circle at 34% 30%, #E8B983 0%, #B86A30 62%, #7A3F17 100%)" }} />
          <div style={{ fontFamily: "Instrument Serif", fontStyle: "italic", fontSize: 38, letterSpacing: "-0.01em" }}>Oneul Ondo</div>
          <div style={{ fontSize: 15, letterSpacing: "0.18em", color: mute, marginLeft: 2 }}>오늘온도</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 19, letterSpacing: "0.08em", color: mute }}>
            <div style={{ width: 34, height: 1, background: acc }} />
            {cover.category}
          </div>
          <div style={{ marginTop: 22, fontSize: titleSize, fontWeight: 600, lineHeight: 1.22, letterSpacing: "-0.035em", wordBreak: "keep-all", overflowWrap: "break-word" }}>
            {cover.title}
          </div>
          {cover.description && <div style={{ fontSize: 24, marginTop: 22, lineHeight: 1.5, color: ink2, wordBreak: "keep-all" }}>{cover.description}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `1px solid ${line}`, paddingTop: 20, fontSize: 18, color: mute }}>
          <div>매일 아침 손에 드는 컵을, 하나로.</div>
          <div style={{ fontFamily: "Instrument Serif", fontStyle: "italic", fontSize: 24, color: acc }}>470 ml</div>
        </div>
      </div>
      <div style={{ display: "flex", width: 470, height: "100%" }}>
        {/* ImageResponse renders the embedded photo bytes. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/jpeg;base64,${photo.toString("base64")}`} alt={cover.photo.alt} width={470} height={630} style={{ objectFit: "cover", width: 470, height: 630 }} />
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Pretendard", data: regular, weight: 400, style: "normal" },
        { name: "Pretendard", data: semi, weight: 600, style: "normal" },
        { name: "Instrument Serif", data: serif, weight: 400, style: "italic" },
      ],
    },
  );
}
