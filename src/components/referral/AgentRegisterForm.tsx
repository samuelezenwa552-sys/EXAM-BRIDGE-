"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUpAgent } from "@/app/actions/auth";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PasswordInput from "@/components/ui/PasswordInput";

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
export default function AgentRegisterForm() {
  const router = useRouter();
  const [error,setError]=useState<string|null>(null);
  const [success,setSuccess]=useState<string|null>(null);
  const [loading,setLoading]=useState(false);
  async function handleSubmit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setLoading(true); setError(null); setSuccess(null);
    try {
      const result=await signUpAgent(new FormData(e.currentTarget));
      if(result?.error){setError(result.error);return;}
      setSuccess("Your agent application has been submitted. Check your email if confirmation is required. You can sign in to view your application status.");
      setTimeout(()=>router.push("/login"),2500);
    } catch(err) { setError(err instanceof Error?err.message:"Registration failed."); }
    finally {setLoading(false);}
  }
  return <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-border bg-surface p-4">
    {error&&<div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>}
    {success&&<div className="p-3 rounded-xl bg-green-50 text-green-800 text-sm">{success}</div>}
    <p className="text-xs text-text-secondary">Already have a student account? <Link href="/login" className="text-primary font-medium">Sign in</Link>, then apply from your student profile. Bank details are added later after registration.</p>
    <Input name="firstName" label="First name" required maxLength={80}/>
    <Input name="middleName" label="Middle name (optional)" maxLength={80}/>
    <Input name="lastName" label="Last name" required maxLength={80}/>
    <Input name="phone" type="tel" label="Phone number" required maxLength={20}/>
    <Input name="email" type="email" label="Email address" required/>
    <label className="block text-sm font-medium text-text-primary">State
      <select name="state" required defaultValue="" className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm">
        <option value="" disabled>Select state</option>{states.map(x=><option key={x} value={x}>{x}</option>)}
      </select>
    </label>
    <PasswordInput name="password" label="Password (at least 8 characters)" required minLength={8}/>
    <PasswordInput name="confirmPassword" label="Confirm password" required minLength={8}/>
    <Button type="submit" fullWidth disabled={loading}>{loading?"Submitting…":"Register as an Agent"}</Button>
  </form>;
}
