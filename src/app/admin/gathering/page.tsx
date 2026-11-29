import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminWorkspace } from "@/components/admin-workspace";

export const dynamic = "force-dynamic";
export default async function GatheringPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") redirect("/admin/login");
  return <AdminWorkspace section="gathering" />;
}
