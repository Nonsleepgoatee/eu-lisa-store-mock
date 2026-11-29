import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { NextResponse } from "next/server";

/** Validate the active Supabase session and its trusted app_metadata admin claim. */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { response: NextResponse.json({ error: "請先登入管理員帳號。" }, { status: 401 }) } as const;
  }
  if (user.app_metadata?.role !== "admin") {
    return { response: NextResponse.json({ error: "此帳號沒有管理員權限。" }, { status: 403 }) } as const;
  }
  return { user } as const;
}

export function isDenied(
  result: Awaited<ReturnType<typeof requireAdmin>>
): result is Extract<Awaited<ReturnType<typeof requireAdmin>>, { response: unknown }> {
  return "response" in result && result.response !== undefined;
}
