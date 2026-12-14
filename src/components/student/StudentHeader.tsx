"use client";

import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import LiveNotificationBell from "@/components/shared/LiveNotificationBell";
import {
  useStudentMenu,
  useStudentUser,
} from "@/components/student/StudentMenuContext";

interface StudentHeaderProps {
  title?: string;
  showBack?: boolean;
  backHref?: string;
  userName?: string;
  avatarUrl?: string | null;
  unreadCount?: number;
  onOpenSidebar?: () => void;
}

export default function StudentHeader({
  title,
  showBack,
  backHref = "/dashboard",
  userName,
  avatarUrl,
  unreadCount = 0,
  onOpenSidebar,
}: StudentHeaderProps) {
  const openFromContext = useStudentMenu();
  const user = useStudentUser();
  const openSidebar = onOpenSidebar ?? openFromContext;

  const name = (userName && userName.trim()) || user.fullName || "Student";
  // Prefer non-empty prop; otherwise fall back to layout context
  const src =
    (avatarUrl && avatarUrl.trim()) || user.avatarUrl || null;

  const initials =
    name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST";

  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-border">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-2">
        <button
          type="button"
          onClick={() => openSidebar?.()}
          className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-text-secondary hover:bg-primary-light hover:text-primary"
          aria-label="Open menu"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        {showBack ? (
          <Link
            href={backHref}
            className="text-primary text-sm font-medium min-h-[44px] flex items-center"
          >
            ← Back
          </Link>
        ) : null}
        {title ? (
          <h1 className="font-heading font-semibold text-text-primary text-base flex-1 truncate">
            {title}
          </h1>
        ) : (
          <div className="flex-1" />
        )}
        <LiveNotificationBell href="/notifications" initialCount={Math.max(unreadCount, user.unreadCount)} label="Student notifications" />
        <Link
          href="/profile"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center"
          aria-label="Profile"
        >
          <Avatar initials={initials} src={src} size="sm" />
        </Link>
      </div>
    </header>
  );
}
