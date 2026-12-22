export const collections = [
  {id:"new", title:"新品系列"},
  {id:"classic", title:"經典系列"},
  {id:"explore", title:"更多商品"},
] as const;

export type Gallery = { poster_url:string|null; image_urls:string[]; collection_label:string };
export function photos(product:Gallery) {
  return Array.from(new Set([product.poster_url, ...product.image_urls].filter((url):url is string=>!!url)));
}
