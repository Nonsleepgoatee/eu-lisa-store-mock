import {createAdminClient} from "@/lib/supabase/admin";
import {isDenied,requireAdmin} from "@/lib/admin-auth";
import {randomUUID} from "node:crypto";
import {NextResponse} from "next/server";

const extensions = new Map([["image/jpeg","jpg"],["image/png","png"],["image/webp","webp"],["image/avif","avif"]]);
export async function POST(request:Request){
  const auth=await requireAdmin();
  if(isDenied(auth)) return auth.response;
  const file=(await request.formData()).get("photo");
  if(!(file instanceof File) || !extensions.has(file.type) || !file.size || file.size>4194304)
    return NextResponse.json({error:"請選擇 4 MB 以內的 JPEG、PNG、WEBP 或 AVIF 圖片。"},{status:400});
  const bucket=createAdminClient().storage.from("product-posters");
  const path=randomUUID()+"."+extensions.get(file.type);
  const {error}=await bucket.upload(path,file,{contentType:file.type});
  if(error) return NextResponse.json({error:"圖片上傳失敗，請重試。"},{status:503});
  return NextResponse.json({url:bucket.getPublicUrl(path).data.publicUrl});
}
