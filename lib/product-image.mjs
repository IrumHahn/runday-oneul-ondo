import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { ShopError } from "./db.mjs";

export const maxProductImageBytes = 4 * 1024 * 1024;

export async function uploadProductImage(bytes, detail = false) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new ShopError("사진 업로드에 필요한 BLOB_READ_WRITE_TOKEN을 설정해 주세요.");
  if (bytes.length > maxProductImageBytes) throw new ShopError("사진은 4MB 이하로 올려 주세요.");

  const header = bytes.subarray(0, 12);
  let format;
  if (header.subarray(0, 3).toString("hex") === "ffd8ff") format = "jpeg";
  if (header.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") format = "png";
  if (header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP") format = "webp";
  if (detail && /^GIF8[79]a$/.test(header.toString("ascii", 0, 6))) format = "gif";
  if (detail && header.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(header.toString("ascii", 8, 12))) format = "avif";
  if (!format) throw new ShopError("JPEG, PNG, WebP 사진을 올려 주세요.");

  try {
    const blob = await put(`products/${randomUUID()}.${format}`, bytes, { access: "public", contentType: `image/${format}` });
    return blob.url;
  } catch {
    throw new ShopError("사진을 업로드하지 못했습니다. 공개 Blob 연결을 확인해 주세요.");
  }
}
