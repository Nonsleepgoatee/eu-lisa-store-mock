"use client";
import {useRef, useState} from "react";
import {collections,photos, type Gallery} from "@/lib/collections";

export function ProductGallery({product}:{product:Gallery & {name:string}}) {
  const images = photos(product);
  const [index,setIndex] = useState(0);
  const start = useRef<[number,number] | null>(null);
  const move = (delta:number) => setIndex(i=>(i+delta+images.length)%images.length);
  return <div className="poster-image relative touch-pan-y overflow-hidden bg-[#dedbd2]"
    onTouchStart={e=>{start.current=[e.touches[0].clientX,e.touches[0].clientY]}}
    onTouchEnd={e=>{
      if (!start.current || images.length<2) return;
      const dx=e.changedTouches[0].clientX-start.current[0];
      const dy=e.changedTouches[0].clientY-start.current[1];
      if(Math.abs(dx)>Math.max(35,Math.abs(dy))) move(dx<0?1:-1);
      start.current=null;
    }}>
    {images.length ? <img className="absolute inset-0 h-full w-full object-cover" src={images[index] ?? images[0]} alt={product.name+" · "+(index+1)} /> :
      <span className="absolute inset-0 grid place-items-center font-serif text-3xl text-ink/30">Hygge</span>}
    {images.length>1 && <>
      <button type="button" onClick={()=>move(-1)} aria-label={product.name+" 上一張"} className="absolute left-1 top-1/2 h-10 w-9 -translate-y-1/2 bg-paper/90 text-xl">‹</button>
      <button type="button" onClick={()=>move(1)} aria-label={product.name+" 下一張"} className="absolute right-1 top-1/2 h-10 w-9 -translate-y-1/2 bg-paper/90 text-xl">›</button>
      <span aria-live="polite" className="absolute bottom-2 right-2 bg-paper/95 px-2 py-1 text-xs">{index+1} / {images.length}</span>
    </>}
  </div>;
}

export function GalleryEditor({product,busy,onLoading}:{product:Gallery|null;busy:boolean;onLoading:(state:boolean)=>void}) {
  const [urls,setUrls]=useState(product?photos(product):[]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  async function upload(files:File[]) {
    onLoading(true);setLoading(true); setError("");
    try {
      for(const file of files){
        if(file.size>4*1024*1024) throw Error(file.name+" 超過 4 MB");
        const body=new FormData();
        body.set("photo",file);
        const r=await fetch("/api/admin/photos",{method:"POST",body});
        const result=await r.json();
        if(!r.ok) throw Error(result.error);
        setUrls(prev=>[...prev,result.url]);
      }
    } catch(e){setError(e instanceof Error?e.message:"上傳失敗");}
    finally{onLoading(false);setLoading(false);}
  }
  return <fieldset disabled={busy || loading} className="space-y-3 text-xs">
    <label className="block">商品分類<select name="collection_label" defaultValue={product?.collection_label ?? "new"} className="mt-2 block min-h-11 w-full border border-line bg-paper px-3">
      {collections.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
    </select></label>
    <label className="block">商品圖片 · 可多選，每張上限 4 MB
      <input className="mt-2 block w-full" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>{
        const files=Array.from(e.target.files??[]);e.target.value="";void upload(files);
      }}/>
    </label>
    {loading && <p role="status">圖片上傳中…</p>}
    {error && <p role="alert">{error}</p>}
    <input type="hidden" name="image_urls" value={JSON.stringify(urls)}/>
    <div className="grid grid-cols-3 gap-2">{urls.map((url,i)=><div key={url}>
      <button type="button" aria-pressed={i===0} className="w-full" onClick={()=>setUrls([url,...urls.filter(v=>v!==url)])}>
        <img src={url} alt={"圖片 "+(i+1)} className="aspect-square w-full object-cover"/>
        <span className={i===0?"block bg-olive py-2 text-white":"block border border-line py-2"}>{i===0?"目前主圖":"設為主圖"}</span>
      </button>
      <button type="button" className="w-full py-2 text-clay" onClick={()=>setUrls(urls.filter(v=>v!==url))}>移除</button>
    </div>)}</div>
  </fieldset>;
}
