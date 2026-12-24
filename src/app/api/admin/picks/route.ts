import {createAdminClient} from "@/lib/supabase/admin";
import {requireAdmin,isDenied} from "@/lib/admin-auth";
import {supplierURL,supplierId,tags,type PickItem} from "@/lib/supplier";
import {collections} from "@/lib/collections";
const fail=(error:string,status=400)=>Response.json({error},{status});

export async function POST(request:Request){
  const auth=await requireAdmin();
  if(isDenied(auth))return auth.response;
  const body=await request.json().catch(()=>null);
  if(!Array.isArray(body?.items)||!body.items.length||typeof body.publish!=="boolean")return fail("請確認選品車。");
  const admin=createAdminClient();
  const {data:drop}=await admin.from("drops").select("id,status").eq("id",body.drop).eq("fulfillment_mode","europe")
    .order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(!drop||(body.publish&&drop.status!=="open"))return fail("本期選品檔已變更，請重新整理。",409);
  const base=admin.storage.from("product-posters").getPublicUrl("").data.publicUrl;
  const rows=[];
  for(const item of body.items as PickItem[]){
    const url=supplierURL(item?.url);
    if(!url||!item.name?.trim?.()||item.name.length>180||typeof item.description!=="string"||item.description.length>2000||
      !Array.isArray(item.tags)||!collections.some(c=>c.id===item.label)||!Array.isArray(item.images)||
      !item.images.length||item.images.length>16||item.images.some(i=>typeof i!=="string"||(!supplierURL(i,true)&&!i.startsWith(base)))||
      !/^[1-9]\d{0,8}$/.test(item.price))return fail("請確認來源、商品名稱、圖片、分類與正整數售價。");
    rows.push({supplier_url:url,supplier_id:supplierId(url),supplier_tags:tags(item.tags.join(",")),name:item.name.trim(),
      description:item.description,drop_id:drop.id,price_twd:Number(item.price),unit_label:"件",unit_step:1,
      image_urls:item.images,poster_url:item.images[0],collection_label:item.label,is_available:body.publish});
  }
  const {error}=await admin.from("products").insert(rows);
  if(error)return fail(error.code==="23505"?"此檔期已有相同商品，請使用重新上架。":"匯入失敗，請檢查商品資料。",409);
  return Response.json({ok:true});
}
export async function PATCH(request:Request){
  const auth=await requireAdmin();
  if(isDenied(auth))return auth.response;
  const body=await request.json().catch(()=>null);
  if(!Array.isArray(body?.ids)||!body.ids.length||typeof body.visible!=="boolean"||body.ids.some((id:unknown)=>typeof id!=="string"||!/^[a-f0-9-]{36}$/i.test(id)))return fail("請選擇商品。");
  const admin=createAdminClient();
  const {data:drop}=await admin.from("drops").select("status").eq("id",body.drop).eq("fulfillment_mode","europe").maybeSingle();
  if(!drop||(body.visible&&drop.status!=="open"))return fail("請先開放歐洲選品檔。");
  const {data,error}=await admin.from("products").update({is_available:body.visible}).eq("drop_id",body.drop).in("id",body.ids).select("id");
  if(error||data.length!==body.ids.length)return fail("請重新整理並核對上架狀態。",409);
  return Response.json({ok:true});
}
