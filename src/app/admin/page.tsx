import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  return (
    <main className="mx-auto min-h-[calc(100vh-76px)] max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="eyebrow text-olive">LISA / ADMINISTRATION</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-serif text-4xl sm:text-5xl">管理後台</h1><p className="mt-3 text-sm text-muted">登入身分：{user.email}</p></div>
        <form action="/admin/sign-out" method="post"><button className="border border-line px-4 py-3 text-xs tracking-wide transition hover:border-clay">登出</button></form>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[["本期選品", "建立與管理 Drops、商品與價格。"], ["訂單管理", "查看付款狀態、配送進度與備註。"], ["安全提醒", "私人收件資料僅以加密密文儲存。"]].map(([title, copy]) => (
          <section key={title} className="border border-line bg-white/30 p-5 sm:p-6"><p className="eyebrow text-clay">WORKSPACE</p><h2 className="mt-4 font-serif text-2xl">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{copy}</p></section>
        ))}
      </div>
      <p className="mt-8 border-l-2 border-olive pl-4 text-sm leading-6 text-muted">管理介面基礎已就緒。後續資料操作應由受保護的伺服器端程式處理，並以資料庫 RLS 和管理員 app_metadata 權限作最終授權判斷。</p>
    </main>
  );
}
