"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import Logo from "@/components/brand/Logo";
import Avatar from "@/components/ui/Avatar";

interface StudentSidebarProps {
  open?: boolean;
  onClose?: () => void;
  userName?: string;
  avatarUrl?: string | null;
  isSubscribed?: boolean;
  unreadCount?: number;
  hasAgentAccess?: boolean;
}

const mainNav = [
  { href: "/dashboard", label: "Home" },
  { href: "/subjects", label: "Subjects" },
  { href: "/cbt", label: "CBT" },
  { href: "/downloads", label: "Downloads" },
  { href: "/progress", label: "Progress" },
  { href: "/results", label: "Results" },
  { href: "/referrals", label: "Referrals" },
  { href: "/profile", label: "Profile" },
];

const secondaryNavBase = [
  { href: "/notifications", label: "Notifications" },
];

export default function StudentSidebar({
  open = false,
  onClose,
  userName = "Student",
  avatarUrl = null,
  isSubscribed = false,
  unreadCount = 0,
  hasAgentAccess = false,
}: StudentSidebarProps) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const initials =
    userName
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST";

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-text-primary/40 transition-opacity duration-200 lg:hidden",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
        aria-hidden
      />

      <aside
        className={cn(
          "fixed lg:sticky top-0 left-0 z-50 h-screen w-[50vw] max-w-[280px] lg:w-64 bg-[#087A3D] text-white border-r border-emerald-900 lg:bg-surface lg:text-text-primary lg:border-border flex flex-col transition-transform duration-200 ease-out",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="p-4 border-b border-border flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 min-w-0"
            onClick={onClose}
          >
            <Logo size={40} />
            <div className="min-w-0">
              <p className="font-heading font-bold text-primary text-sm leading-tight">
                Exam Bridge
              </p>
              <p className="text-xs text-text-muted truncate">{userName}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/15 hover:text-white lg:text-text-secondary lg:hover:bg-primary-light lg:hover:text-primary"
            aria-label="Close menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium transition-colors",
                isActive(item.href)
                  ? "bg-white/20 text-white lg:bg-primary-light lg:text-primary"
                  : "text-white/90 hover:bg-white/15 hover:text-white lg:text-text-secondary lg:hover:bg-primary-light/60 lg:hover:text-primary"
              )}
            >
              {item.label}
            </Link>
          ))}
          {hasAgentAccess ? (
            <Link href="/agent/dashboard" onClick={onClose}
              className="flex min-h-[44px] items-center rounded-xl bg-white/15 px-3 text-sm font-medium text-white hover:bg-white/25">
              Open Agent Dashboard →
            </Link>
          ) : (
            <Link href="/profile/apply-agent" onClick={onClose}
              className="flex min-h-[44px] items-center rounded-xl bg-white/15 px-3 text-sm font-medium text-white hover:bg-white/25">
              Become an Agent →
            </Link>
          )}
          <div className="pt-3 mt-2 border-t border-border space-y-1">
            {(isSubscribed ? secondaryNavBase : [...secondaryNavBase, { href: "/subscribe", label: "Subscribe" }]).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-primary-light text-primary"
                    : "text-text-secondary hover:bg-primary-light/60 hover:text-primary"
                )}
              >
                {item.label}
                {item.href === "/notifications" && unreadCount > 0 && <span className="ml-auto h-2 w-2 rounded-full bg-red-600" aria-label="Unread notifications" />}
              </Link>
            ))}
          </div>
        </nav>

        <div className="p-3 border-t border-border">
          <Link
            href="/profile"
            onClick={onClose}
            className="flex items-center gap-3 min-h-[52px] px-2 rounded-xl hover:bg-white/10 lg:hover:bg-primary-light/50"
          >
            <Avatar initials={initials} src={avatarUrl} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate lg:text-text-primary">
                {userName}
              </p>
              <p className="text-xs text-emerald-100 lg:text-text-muted">View profile</p>
            </div>
          </Link>
        </div>
      </aside>
    </>
  );
}
