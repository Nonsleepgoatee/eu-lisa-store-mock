import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function UnauthorizedPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  return <main className="mx-auto max-w-xl px-5 py-20"><p className="eyebrow text-clay">Hygge / PRIVATE AREA</p><h1 className="mt-3 font-serif text-4xl">沒有管理員權限</h1><p className="mt-4 text-sm leading-6 text-muted">目前登入的帳號沒有管理員角色。請使用已授權的管理員帳號，或聯繫系統管理員。</p><Link className="mt-6 inline-block border border-ink px-5 py-3 text-xs" href="/admin/sign-out">登出並返回登入頁</Link></main>;
}
