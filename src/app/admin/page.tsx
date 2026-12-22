import { TestMailPanel } from "@/components/test-mail-panel";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminReportExports } from "@/components/admin-report-exports";

export const dynamic = "force-dynamic";

const cards = [
  { key: "orders", label: "本期訂單總數", caption: "目前選品檔" },
  { key: "awaiting", label: "待確認匯款", caption: "已提交末五碼" },
  { key: "gathering", label: "待向歐洲下單", caption: "商品集貨數量" },
  { key: "transit", label: "歐洲運送中", caption: "已下單／跨境運送" },
  { key: "ready", label: "台灣配送", caption: "抵台／已寄 7-ELEVEN" },
  { key: "refunds", label: "待處理退款", caption: "需要退款" },
] as const;

export default async function AdminPage() {
  const sessionClient = await createClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") redirect("/admin/login");

  const counts = { orders: 0, awaiting: 0, gathering: 0, transit: 0, ready: 0, refunds: 0 };
  try {
    const admin = createAdminClient();
    const { data: drops } = await admin.from("drops").select("id, title, created_at").order("created_at", { ascending: false }).limit(1);
    const drop = drops?.[0];
    if (drop) {
      const { data: orders } = await admin.from("orders").select("id, payment_status, fulfillment_status").eq("drop_id", drop.id);
      counts.orders = orders?.length ?? 0;
      counts.awaiting = orders?.filter((order) => order.payment_status === "last5_submitted").length ?? 0;
      counts.gathering = orders?.filter((order) => order.fulfillment_status === "in_gathering_cart").length ?? 0;
      counts.transit = orders?.filter((order) => ["ordered_eu", "in_transit_eu_tw"].includes(order.fulfillment_status)).length ?? 0;
      counts.ready = orders?.filter((order) => ["arrived_tw", "shipped_711"].includes(order.fulfillment_status)).length ?? 0;
      counts.refunds = orders?.filter((order) => order.payment_status === "refund_needed").length ?? 0;
    }
  } catch (error) { console.error("Admin dashboard counts could not load:", error); }

  return <main className="mx-auto min-h-[calc(100vh-76px)] max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="eyebrow text-olive">Hygge / ADMINISTRATION</p><h1 className="mt-3 font-serif text-4xl sm:text-5xl">管理工作台</h1><p className="mt-3 text-sm text-muted">登入身分：{user.email}</p></div><form action="/admin/sign-out" method="post"><button className="border border-line px-4 py-3 text-xs tracking-wide transition hover:border-clay">登出</button></form></div>
    <nav className="mt-8 flex flex-wrap gap-2 border-y border-line py-3 text-xs">{[["/admin", "總覽"], ["/admin/drops", "選品檔與商品"], ["/admin/gathering", "採購集貨"], ["/admin/orders", "訂單與包貨"]].map(([href, label]) => <Link key={href} href={href} className="border border-line px-4 py-3 transition hover:border-clay">{label}</Link>)}</nav>
    <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cards.map((card, index) => <article key={card.key} className="border border-line bg-white/30 p-5 sm:p-6"><p className="eyebrow text-clay">{String(index + 1).padStart(2, "0")} / OVERVIEW</p><div className="mt-5 flex items-end justify-between gap-3"><h2 className="font-serif text-xl">{card.label}</h2><strong className="font-serif text-4xl font-normal">{counts[card.key]}</strong></div><p className="mt-2 text-xs text-muted">{card.caption}</p></article>)}</section>
    <AdminReportExports />
    <TestMailPanel />
    <section className="mt-8 grid gap-4 sm:grid-cols-3">{[["/admin/drops", "管理選品檔", "建立新檔期、調整商品與海報。"], ["/admin/gathering", "開始採購集貨", "彙總商品數量並一次標記歐洲下單。"], ["/admin/orders", "訂單核對與包貨", "確認匯款、處理退款並準備 7-ELEVEN 包裹。"]].map(([href, title, text]) => <Link key={href} href={href} className="border border-line p-5 transition hover:border-clay"><p className="eyebrow text-olive">WORKSPACE ↗</p><h2 className="mt-4 font-serif text-2xl">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{text}</p></Link>)}</section>
    <p className="mt-8 border-l-2 border-olive pl-4 text-sm leading-6 text-muted">摘要統計以最新建立的選品檔為範圍。客戶收件資訊只在已驗證的管理員包貨檢視中於伺服器解密。</p>
  </main>;
}
