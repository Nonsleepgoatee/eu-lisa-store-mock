export function supplierURL(value:unknown,photo=false) {
  if(typeof value!=="string" || value.length>2048)return "";
  try {
    const u=new URL(value);
    if(!/^https:\/\/(www\.)?scandinavia-design\.fr$/.test(u.origin)||u.username||u.password)return "";
    if(photo)return u.href;
    if(!/^\/shop\/(?:[a-z]{2}\/)?[^/]+\/\d+-[^/]+\.html$/i.test(u.pathname))return "";
    return u.origin+u.pathname;
  } catch {return ""}
}
export const supplierId=(url:string)=>supplierURL(url).split("/").pop()?.split("-")[0]||"";
export function tags(value:string) {
  return [...new Set(value.split(/[,，、\n]/).map(s=>s.trim()).filter(Boolean))].slice(0,16).map(t=>t.slice(0,70));
}
export type PickItem={url:string;name:string;images:string[];tags:string[];label:string;price:string;description:string};
export function parseCart(raw:string):PickItem[]{
  const data=raw.trim().startsWith("[")?JSON.parse(raw):raw.trim().split(/\s+/).map(url=>({url}));
  if(!Array.isArray(data)||!data.length)throw Error("請貼上選品車或商品連結。");
  return data.map(item=>{
    const url=supplierURL(item?.url);
    if(!url) throw Error("僅接受 Scandinavia Design 單一商品連結。");
    const slug=decodeURIComponent(url.split("/").pop()!).replace(/^\d+-|(-\d{12,14})?\.html$/g,"").replaceAll("-"," ");
    return {url,name:String(item.name||slug).slice(0,180),label:"new",price:"",description:"",
      tags:tags((Array.isArray(item.tags)?item.tags:[url.split("/").at(-2)]).join(",")),
      images:Array.isArray(item.images)?item.images.map((i:unknown)=>supplierURL(i,true)).filter(Boolean).slice(0,16):[]}
  });
}
