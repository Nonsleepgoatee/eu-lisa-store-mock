import { revalidatePath } from "next/cache";
import { requireAdmin, isDenied } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushTestMail, type MailRow, mailFields, preview, testConfig } from "@/lib/test-mail";

async function retry() {
  "use server";
  if (isDenied(await requireAdmin())) throw new Error("Admin required");
  await flushTestMail();
  revalidatePath("/admin");
}

export async function TestMailPanel() {
  const db = createAdminClient();
  const {data, error} = await db.from("test_mail_events")
    .select(mailFields).order("created_at",{ascending:false}).limit(12).overrideTypes<MailRow[], {merge:false}>();
  const {count} = await db.from("test_mail_events").select("id",{count:"exact",head:true}).is("accepted_at",null);
  const enabled = !!testConfig();
  return <section className="my-8 border border-line p-5 text-sm">
    <h2 className="font-serif text-xl">測試郵件 · 最近 12 封</h2>
    <p className="my-3">{enabled ? "僅寄至指定測試信箱" : "僅預覽，尚未設定 Resend"} · 待寄 {count ?? "—"}</p>
    {error && <p>無法讀取測試郵件</p>}
    {data?.map(row => {
      const mail = preview(row.event,row.order_code,row.order_contacts.orders);
      return <details key={row.id} className="border-t border-line py-2">
        <summary className="cursor-pointer">{row.order_code} · {mail.subject} · {row.accepted_at ? "Resend 已接受" : row.last_error || "待寄"}</summary>
        <iframe sandbox="" title={mail.subject} className="h-[680px] w-full" srcDoc={mail.html} />
      </details>;
    })}
    {enabled && !!count && <form action={retry}><button className="mt-3 border border-ink p-3">寄送待寄測試郵件（最多 10 封）</button></form>}
  </section>;
}
