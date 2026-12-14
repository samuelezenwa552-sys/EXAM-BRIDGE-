import RefreshOnMount from "@/components/shared/RefreshOnMount";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Card from "@/components/ui/Card";
import NotificationControls from "@/components/shared/NotificationControls";

export const dynamic = "force-dynamic";

export default async function AgentNotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  await supabase.from("notifications").update({ read: true }).eq("student_id", user.id).eq("read", false).or("audience.eq.agent,audience.is.null");
  const { data: rows } = await supabase.from("notifications")
    .select("id,title,body,read,created_at,action_url")
    .eq("student_id", user.id).or("audience.eq.agent,audience.is.null")
    .order("created_at", { ascending: false }).limit(100);

  return <div className="px-4 py-5 sm:px-6 max-w-3xl mx-auto"><RefreshOnMount />
    <h1 className="font-heading text-2xl font-bold">Notifications</h1>
    <p className="mb-4 mt-1 text-sm text-text-muted">Updates and announcements for your agent account.</p>
    {!rows?.length ? <Card className="py-8 text-sm text-center text-text-muted">You have no notifications.</Card> : <div className="space-y-3">{rows.map((n) => <Card key={n.id} padding="sm" className={n.read ? "opacity-80" : "border-primary/25 bg-primary-light/15"}>
      {n.action_url ? <Link href={n.action_url} className="font-semibold text-primary hover:underline">{n.title} →</Link> : <p className="font-semibold">{n.title}</p>}
      {n.body && <p className="mt-1 text-sm text-text-secondary">{n.body}</p>}
      <p className="mt-2 text-[10px] text-text-muted">{new Date(n.created_at).toLocaleString("en-NG")}</p>
      <NotificationControls id={n.id} audience="agent" initiallyRead={n.read} />
    </Card>)}</div>}
  </div>;
}
