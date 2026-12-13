"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { applyAsAgent } from "@/app/actions/auth";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
const states=["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
export default function ApplyAsAgentForm({initial}:{initial?:{firstName?:string;middleName?:string;lastName?:string;state?:string}}) {
 const [error,setError]=useState<string|null>(null),[success,setSuccess]=useState(false),[loading,setLoading]=useState(false);
 const router=useRouter();
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setLoading(true);setError(null);try{const r=await applyAsAgent(new FormData(e.currentTarget));if(r.error){setError(r.error);return;}setSuccess(true);setTimeout(()=>router.push("/agent/dashboard"),1200);}catch(err){setError(err instanceof Error?err.message:"Could not submit application.");}finally{setLoading(false);}}
 return <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-surface p-4 max-w-md">
 {error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
 {success&&<p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Application submitted. Your student account remains unchanged.</p>}
 <p className="text-sm text-text-secondary">Would you like to become an ExamBridge Referral Agent? Your existing account will be used; no second account will be created.</p>
 <Input name="firstName" label="First name" defaultValue={initial?.firstName} required/>
 <Input name="middleName" label="Middle name (optional)" defaultValue={initial?.middleName}/>
 <Input name="lastName" label="Last name" defaultValue={initial?.lastName} required/>
 <label className="block text-sm font-medium">State of Origin<select name="state" required defaultValue={initial?.state||""} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-3"><option value="" disabled>Select state</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
 <div className="flex gap-2"><Button type="submit" fullWidth disabled={loading}>{loading?"Submitting…":"Yes, Become an Agent"}</Button><Button type="button" variant="secondary" onClick={()=>router.back()}>Cancel</Button></div>
 </form>;
}
