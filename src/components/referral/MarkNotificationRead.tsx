"use client";

import { useState } from "react";
import { markMyNotificationRead } from "@/lib/actions/student/notifications";

export default function MarkNotificationRead({ id }: { id: string }) {
  const [done, setDone] = useState(false);

  return (
    <button
      type="button"
      disabled={done}
      onClick={async () => {
        const result = await markMyNotificationRead(id);
        if (!result.error) setDone(true);
      }}
      className="shrink-0 text-xs font-semibold text-primary"
    >
      {done ? "Read" : "Mark read"}
    </button>
  );
}
