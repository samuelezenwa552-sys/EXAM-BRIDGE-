import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {redirect} from "next/navigation";
import MarkNotificationRead from "@/components/referral/MarkNotificationRead";
export const dynamic="force-dynamic";
export default async function Page(){
 const s=await createClient(); const {data:{user}}=await s.auth.getUser(); if(!user)redirect("/login");
 const {data:rows}=await s.from("notifications").select("id,title,body,read,created_at,action_url").eq("student_id",user.id).or("audience.eq.agent,audience.is.null").order("created_at",{ascending:false}).limit(100);
 return <section className="rounded-2xl border border-border bg-surface p-5"><h1 className="text-2xl font-bold">Notifications</h1><p className="mb-4 mt-1 text-sm text-text-muted">Updates and announcements for your agent account.</p>{!rows?.length?<p className="py-8 text-sm text-text-muted">You have no notifications.</p>:rows.map(n=><article key={n.id} className="flex items-start justify-between gap-3 border-b py-4"><div className="min-w-0">{n.action_url?<Link href={n.action_url} className="font-semibold text-primary hover:underline">{n.title} →</Link>:<b>{n.title}</b>}<p className="mt-1 text-sm text-text-secondary">{n.body}</p><small className="text-text-muted">{new Date(n.created_at).toLocaleString("en-NG")}</small></div>{!n.read&&<MarkNotificationRead id={n.id}/>}</article>)}</section>
}
