export const collections = [
  {id:"new", title:"New collection"},
  {id:"classic", title:"Classic"},
  {id:"explore", title:"Exploring more collection"},
] as const;

export type Gallery = { poster_url:string|null; image_urls:string[]; collection_label:string };
export function photos(product:Gallery) {
  return Array.from(new Set([product.poster_url, ...product.image_urls].filter((url):url is string=>!!url)));
}
