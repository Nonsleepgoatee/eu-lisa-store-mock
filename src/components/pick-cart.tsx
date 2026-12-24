"use client";
import {useState} from "react";
import {collections} from "@/lib/collections";
import {parseCart,supplierId,supplierURL,tags,type PickItem} from "@/lib/supplier";

type Drop={id:string;title:string;status:string;fulfillment_mode:string};
type Product={id:string;drop_id:string;name:string;poster_url:string|null;is_available:boolean;supplier_id:string|null;supplier_tags:string[];supplier_url:string|null};
const field="min-h-10 w-full border border-line bg-paper px-3 text-sm";
const button="min-h-10 border border-olive px-3 text-xs disabled:opacity-40";
export function PickCart({drops,products,reload}:{drops:Drop[];products:Product[];reload:()=>Promise<void>}){
  const europe=drops.filter(d=>d.fulfillment_mode==="europe");
  const [target,setTarget]=useState("");
  const drop=europe.find(d=>d.id===target)??europe.find(d=>d.status==="open")??europe[0];
  const [cart,setCart]=useState<PickItem[]>([]);
  const [raw,setRaw]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const stock=products.filter(p=>p.drop_id===drop?.id);
  const known=new Set(stock.map(p=>p.supplier_id));
  const existing=cart.some(i=>known.has(supplierId(i.url)));
  const options=Array.from(new Set(products.flatMap(p=>p.supplier_tags)));
  const shown=stock.filter(p=>[p.name,...p.supplier_tags].join(" ").toLowerCase().includes(query.toLowerCase()));
  function add(){
    try{
      const pending=[...cart];
      let skipped=0;
      for(const item of parseCart(raw)){
        const id=supplierId(item.url);
        if(known.has(id)||pending.some(x=>supplierId(x.url)===id)){skipped++;continue}
        pending.push(item);
      }
      setCart(pending);setRaw("");setNotice(skipped?"略過 "+skipped+" 個重複商品，已入庫商品可在下方重新上架。":"已加入選品車，請確認售價、圖片與標籤。");
    }catch{setNotice("請貼上選品車內容或單一商品網址。")}
  }
  async function send(body:Record<string,unknown>,message:string,method="POST"){
    setBusy(true);setNotice("");
    try{
      const r=await fetch("/api/admin/picks",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await r.json();
      if(!r.ok)throw Error(result.error);
      if(method==="POST")setCart([]);
      setSelected([]);setNotice(message);
      await reload();
    }catch(e){setNotice(e instanceof Error?e.message:"請重新整理確認。")}
    finally{setBusy(false)}
  }
  const toggle=(ids:string[],visible:boolean)=>send({ids,visible,drop:drop?.id},visible?"已上架":"已下架，商品仍保留在庫中。","PATCH");
  return <fieldset disabled={busy} className="my-6 min-w-0 border border-line bg-white/40 p-4 text-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="eyebrow text-olive">Hygge / Buyer’s edit</p><h2 className="my-2 text-2xl">歐洲選品車 · {cart.length}</h2></div>
      <a className={button+" inline-flex items-center"} href="https://www.scandinavia-design.fr/index-en.html" target="_blank" rel="noreferrer">逛 Scandinavia Design ↗</a>
    </div>
    <label>選品檔<select className={field+" my-2"} value={drop?.id??""} onChange={e=>{setTarget(e.target.value);setSelected([])}}>
      {europe.map(d=><option key={d.id} value={d.id}>{d.title} · {d.status==="open"?"開放中":"未開放"}</option>)}
    </select></label>
    {drop?.status!=="open" && <p className="mb-3 text-clay">可先存入商品庫。請在下方開放歐洲選品檔後再上架。</p>}
    <p className="mb-2 text-xs leading-6">用 Hygge 選品車擴充功能複製清單，或貼上商品網址（每行一個，需手動補圖）。僅使用已獲授權的圖片。這裡不會向供應商下單。</p>
    <div className="flex gap-2"><textarea aria-label="選品清單" className={field+" py-2"} placeholder="貼上清單或商品網址" value={raw} onChange={e=>setRaw(e.target.value)}/><button className={button+" shrink-0"} disabled={!raw.trim()} onClick={add}>加入選品車</button></div>
    {notice&&<p role="status" className="my-3 border-l-2 border-clay pl-2">{notice}</p>}
    <datalist id="supplier-tags">{options.map(t=><option key={t} value={t}/>)}</datalist>
    {cart.map((item,i)=>{
      const change=(patch:Partial<PickItem>)=>setCart(old=>old.map((x,j)=>j===i?{...x,...patch}:x));
      return <article key={item.url} className="my-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
        <div className="space-y-2">
          <a className="text-olive underline" href={item.url} target="_blank" rel="noreferrer">供應商商品 #{supplierId(item.url)} ↗</a>
          {known.has(supplierId(item.url))&&<p>此檔期已有商品，請移除重複項目。</p>}
          <label className="block">商品名稱<input className={field} maxLength={180} value={item.name} onChange={e=>change({name:e.target.value})}/></label>
          <label className="block">商品介紹<textarea className={field} maxLength={2000} value={item.description} onChange={e=>change({description:e.target.value})}/></label>
          <div className="grid grid-cols-2 gap-2">
            <label>售價 NT$ / 件<input type="number" className={field} min={1} value={item.price} onChange={e=>change({price:e.target.value})}/></label>
            <label>前台分類<select className={field} value={item.label} onChange={e=>change({label:e.target.value})}>{collections.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
          </div>
          <div className="flex flex-wrap gap-2">{item.tags.map(t=><button key={t} className="bg-olive/10 p-2 text-xs" onClick={()=>change({tags:item.tags.filter(v=>v!==t)})}>{t} ×</button>)}</div>
          <form className="flex" onSubmit={e=>{e.preventDefault();const f=e.currentTarget;change({tags:tags([...item.tags,new FormData(f).get("tag")].join(","))});f.reset()}}>
            <input className={field} name="tag" list="supplier-tags" placeholder="新增或重用標籤"/><button className={button+" shrink-0"}>＋標籤</button>
          </form>
        </div>
        <div>
          <p className="mb-2">點選圖片設為主圖 · 請移除不相關的圖片</p>
          <div className="flex flex-wrap gap-2">{item.images.map((url,j)=><div key={url}>
            <button className="block" onClick={()=>change({images:[url,...item.images.filter(u=>u!==url)]})}><img alt={"圖片 "+(j+1)} referrerPolicy="no-referrer" className="h-28 w-24 object-cover" src={url}/>{j===0?"✓ 主圖":"設為主圖"}</button>
            <button className="w-full py-1 text-xs text-clay" onClick={()=>change({images:item.images.filter(u=>u!==url)})}>移除圖片</button>
          </div>)}</div>
          <label className="my-3 block text-xs">上傳自有或獲授權圖片（每張 4 MB 內）
            <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="mt-2 block w-full" onChange={async e=>{
              const files=Array.from(e.target.files??[]);e.target.value="";
              const images=[...item.images];setBusy(true);
              try{
                for(const file of files){
                  if(images.length>=16||file.size>4194304)throw Error("最多 16 張圖片，每張上限 4 MB。");
                  const data=new FormData();data.set("photo",file);
                  const response=await fetch("/api/admin/photos",{method:"POST",body:data});
                  const result=await response.json();
                  if(!response.ok)throw Error(result.error);
                  images.push(result.url);
                }
              }catch(err){setNotice(err instanceof Error?err.message:"上傳失敗。")}
              finally{change({images});setBusy(false)}
            }}/>
          </label>
          <form className="my-3 flex" onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const u=supplierURL(new FormData(f).get("photo"),true);if(item.images.length>=16)return setNotice("最多 16 張圖片。");if(!u)return setNotice("請使用供應商圖片網址。");change({images:Array.from(new Set([...item.images,u]))});f.reset()}}>
            <input name="photo" className={field} placeholder="供應商圖片網址"/><button className={button+" shrink-0"}>＋圖片</button>
          </form>
          <button className="text-clay underline" onClick={()=>setCart(cart.filter(x=>x!==item))}>從選品車移除</button>
        </div>
      </article>
    })}
    {!!cart.length&&<div className="flex flex-wrap gap-2 py-4">
      <button className={button} disabled={!drop||existing} onClick={()=>send({items:cart,drop:drop.id,publish:false},"已存入商品庫，尚未上架。")}>全部存入商品庫</button>
      <button className={button+" bg-ink text-paper"} disabled={existing||drop?.status!=="open"} onClick={()=>send({items:cart,drop:drop.id,publish:true},"已入庫並上架。")}>確認入庫並上架 · {cart.length} 件</button>
    </div>}
    <h3 className="mb-3 mt-6 border-t border-line pt-4 text-lg">本檔商品庫 · {stock.length}</h3>
    <input className={field} placeholder="搜尋商品或供應商標籤" list="supplier-tags" value={query} onChange={e=>{setQuery(e.target.value);setSelected([])}}/>
    <div className="my-3 flex flex-wrap items-center gap-2">
      <button className={button} onClick={()=>setSelected(selected.length?[]:shown.map(p=>p.id))}>{selected.length?"取消選取":"全選搜尋結果"}</button>
      <button className={button} disabled={!selected.length||drop?.status!=="open"} onClick={()=>toggle(selected,true)}>批次上架</button>
      <button className={button} disabled={!selected.length} onClick={()=>toggle(selected,false)}>批次下架</button>
    </div>
    {shown.map(p=><div key={p.id} className="flex items-center gap-3 border-t border-line py-2">
      <input aria-label={p.name} type="checkbox" checked={selected.includes(p.id)} onChange={e=>setSelected(e.target.checked?[...selected,p.id]:selected.filter(id=>id!==p.id))}/>
      {p.poster_url&&<img src={p.poster_url} className="h-14 w-12 object-cover" alt=""/>}
      <div className="min-w-0 flex-1">{p.name} {p.supplier_url&&<a href={p.supplier_url} rel="noreferrer" target="_blank">↗</a>}
        <p className="text-xs text-muted">{p.is_available?(drop?.status==="open"?"已上架":"開檔時上架"):"已下架"} · {p.supplier_tags.join(" / ")}</p></div>
      <button className={button} disabled={!p.is_available&&drop?.status!=="open"} onClick={()=>toggle([p.id],!p.is_available)}>{p.is_available?"下架":"上架"}</button>
    </div>)}
  </fieldset>
}
