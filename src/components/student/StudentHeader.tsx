"use client";

import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Logo from "@/components/brand/Logo";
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
  showLogo?: boolean;
  unreadDotOnly?: boolean;
}

export default function StudentHeader({
  title,
  showBack,
  backHref = "/dashboard",
  userName,
  avatarUrl,
  unreadCount = 0,
  onOpenSidebar,
  showLogo = false,
  unreadDotOnly = true,
}: StudentHeaderProps) {
  const openFromContext = useStudentMenu();
  const user = useStudentUser();
  const effectiveUnreadCount = unreadCount || user.unreadNotifications;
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
        {showLogo && (
          <Link href="/dashboard" aria-label="Exam Bridge home" className="flex shrink-0 items-center">
            <Logo size={34} />
          </Link>
        )}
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
        <Link
          href="/notifications"
          className="relative p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <svg
            className="w-5 h-5 text-text-secondary"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
          {effectiveUnreadCount > 0 && (
            unreadDotOnly ? (
              <span
                className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white"
                aria-label={`${effectiveUnreadCount} unread notifications`}
              />
            ) : (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-white">
                {effectiveUnreadCount > 9 ? "9+" : effectiveUnreadCount}
              </span>
            )
          )}
        </Link>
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
