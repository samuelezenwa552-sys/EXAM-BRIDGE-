"use client";

import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Logo from "@/components/brand/Logo";
import {
  useAdminMenu,
  useAdminUser,
} from "@/components/admin/AdminMenuContext";

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onMenuClick?: () => void;
  userName?: string;
  avatarUrl?: string | null;
  showLogo?: boolean;
}

export default function AdminHeader({
  title,
  subtitle,
  actions,
  onMenuClick,
  userName,
  avatarUrl,
  showLogo = false,
}: AdminHeaderProps) {
  const openFromContext = useAdminMenu();
  const user = useAdminUser();
  const openSidebar = onMenuClick ?? openFromContext;

  const unreadNotifications = user.unreadNotifications;
  const name = (userName && userName.trim()) || user.fullName || "Admin";
  const src =
    (avatarUrl && avatarUrl.trim()) || user.avatarUrl || null;
  const initials =
    name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AD";

  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-border">
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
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
          {showLogo && <Link href="/admin/dashboard" aria-label="Exam Bridge admin home" className="shrink-0 flex items-center"><Logo size={32} /></Link>}
          <div className="min-w-0">
            <h1 className="text-lg font-heading font-semibold text-text-primary truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-text-muted truncate hidden sm:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {actions}
          <Link href="/admin/notifications" aria-label={`Admin notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`} className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-text-secondary hover:bg-primary-light hover:text-primary">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
            {unreadNotifications > 0 && <span className="absolute right-1 top-1 min-w-[17px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[17px] text-white">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
          </Link>
          <Link
            href="/admin/profile"
            className="flex items-center gap-2 pl-2 border-l border-border min-h-[44px]"
            aria-label="Admin profile"
          >
            <Avatar initials={initials} src={src} size="sm" />
            <div className="hidden md:block">
              <p className="text-sm font-medium text-text-primary leading-tight">
                {name}
              </p>
              <p className="text-[10px] text-text-muted">Admin panel</p>
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}
