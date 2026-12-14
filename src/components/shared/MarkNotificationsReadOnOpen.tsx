"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { markMyNotificationsRead } from "@/lib/actions/notifications";

type Audience = "student" | "agent" | "admin";
export default function MarkNotificationsReadOnOpen({ audiences }: { audiences: Audience[] }) {
  const once = useRef(false);
  const router = useRouter();
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    void markMyNotificationsRead(audiences).then((result) => { if (!result.error) router.refresh(); });
  }, [audiences, router]);
  return null;
}
