import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Logo from "@/components/brand/Logo";

const nav=[
 {href:"/agent/dashboard",label:"Agent Overview"},
 {href:"/agent/referrals",label:"My Referrals"},
 {href:"/agent/link",label:"Referral Link"},
 {href:"/agent/earnings",label:"My Earnings"},
 {href:"/agent/withdrawals",label:"Withdrawals"},
 {href:"/agent/receipts",label:"Payment Receipts"},
 {href:"/agent/notifications",label:"Notifications"},
 {href:"/agent/account",label:"Account Details"},
];
export default async function AgentLayout({children}:{children:React.ReactNode}) {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/login");
 const {data:profile}=await supabase.from("profiles").select("role,full_name").eq("id",user.id).maybeSingle();
 if(profile?.role==="admin") redirect("/admin/dashboard");
 const {data:agent}=await supabase.from("referral_profiles").select("status,account_type,first_name").eq("user_id",user.id).maybeSingle();
 if(!agent||agent.account_type!=="agent") redirect("/dashboard");
 const first=agent.first_name||profile?.full_name?.split(" ")[0]||"Agent";
 return <div className="min-h-screen bg-page">
  <header className="sticky top-0 z-30 border-b border-border bg-surface px-4 py-3 flex items-center justify-between">
   <Link href="/agent/dashboard" className="flex items-center gap-2"><Logo size={36}/><span><b className="block text-primary">ExamBridge</b><small className="text-text-muted">Agent Portal</small></span></Link>
   <div className="flex items-center gap-3 text-sm"><span className="hidden sm:inline text-text-secondary">Welcome, {first}</span><span className={"rounded-full px-3 py-1 text-xs font-semibold "+(agent.status==="active"?"bg-green-100 text-green-800":"bg-amber-100 text-amber-800")}>{agent.status}</span><form action={signOut}><button className="text-primary font-medium">Logout</button></form></div>
  </header>
  <div className="mx-auto flex max-w-7xl gap-5 p-3 md:p-6">
   <aside className="hidden w-60 shrink-0 md:block"><nav className="sticky top-24 rounded-2xl border border-border bg-surface p-3 space-y-1">{nav.map(n=><Link key={n.href} href={n.href} className="block rounded-xl px-3 py-2.5 text-sm text-text-secondary hover:bg-primary-light hover:text-primary">{n.label}</Link>)}<div className="my-2 border-t border-border"/><Link href="/dashboard" className="block rounded-xl px-3 py-2.5 text-sm font-medium text-primary">Open Student Account</Link></nav></aside>
   <main className="min-w-0 flex-1">{children}</main>
  </div>
  <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-border bg-surface p-1 md:hidden">{[{href:"/agent/dashboard",label:"Home"},{href:"/agent/referrals",label:"Referrals"},{href:"/agent/earnings",label:"Earnings"},{href:"/agent/withdrawals",label:"Withdraw"},{href:"/agent/account",label:"Account"}].map(n=><Link key={n.href} href={n.href} className="py-2 text-center text-[11px] text-text-secondary">{n.label}</Link>)}</nav>
  <div className="h-16 md:hidden"/>
 </div>;
}
