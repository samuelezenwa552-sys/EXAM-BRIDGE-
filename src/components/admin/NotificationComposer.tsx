"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { sendNotification } from "@/lib/actions/admin/notifications";

export default function NotificationComposer() {
  const { showToast } = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");

  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      const fd = new FormData();
      fd.set("title", title);
      fd.set("body", body);
      fd.set("audience", audience);
      startTransition(async () => {
        const res = await sendNotification(fd);
        if (!res.success) showToast(res.error || "Failed to send announcement", "error");
        else {
          showToast(`Announcement delivered to ${res.count} dashboard inbox(es)`, "success");
          setTitle(""); setBody(""); router.refresh();
        }
      });
    }}>
      <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <Textarea label="Message" value={body} onChange={(e) => setBody(e.target.value)} rows={4} required />
      <label className="block text-sm font-medium text-text-primary" htmlFor="announcement-audience">Send to</label>
      <select id="announcement-audience" value={audience} onChange={(e) => setAudience(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border text-sm bg-surface">
        <option value="all">Students and active agents</option>
        <option value="students">Students only</option>
        <option value="agents">Active agents only</option>
        <option value="active">Active students only</option>
        <option value="inactive">Inactive students only</option>
      </select>
      <p className="text-xs text-text-muted">A person with both roles receives the announcement in both the student and agent dashboards when both audiences are selected.</p>
      <Button type="submit" fullWidth loading={pending} disabled={!title.trim() || !body.trim()}>Send announcement</Button>
    </form>
  );
}
