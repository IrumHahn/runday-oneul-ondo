import catalog from "../data/seed.json" with { type: "json" };

export const magazineName = "아침의 온도";
export const magazineCategories = [
  "질문에 답하는 글", "쓰는 법", "만든 이야기", "고르는 법",
  "관리·보관법", "선물 가이드", "하루 장면",
];
export const defaultMagazineCategory = "아침 노트";

const tumbler = catalog[0];
export const magazinePhotos = [tumbler.cover, tumbler.wearing, ...tumbler.features.map(({ photo }) => photo), tumbler.mood];
export const magazineCover = tumbler.wearing;
export const shopCover = tumbler.cover;

export function postPhoto(post) {
  const photo = magazinePhotos.find(({ src }) => src === post.cover_src);
  return photo ? { ...photo, alt: post.cover_alt || photo.alt } : shopCover;
}
