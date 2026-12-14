"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import StudentSidebar from "@/components/student/StudentSidebar";
import CacheManager from "@/components/student/CacheManager";

type UserBrief = { fullName: string; avatarUrl: string | null; unreadNotifications: number };

const StudentMenuContext = createContext<() => void>(() => {});
const StudentUserContext = createContext<UserBrief>({
  fullName: "Student",
  avatarUrl: null,
  unreadNotifications: 0,
});

export function useStudentMenu() {
  return useContext(StudentMenuContext);
}

export function useStudentUser() {
  return useContext(StudentUserContext);
}

export function StudentMenuProvider({
  children,
  userName = "Student",
  avatarUrl = null,
  isSubscribed = false,
  agentStatus = null,
  unreadNotifications = 0,
}: {
  children: ReactNode;
  userName?: string;
  avatarUrl?: string | null;
  isSubscribed?: boolean;
  agentStatus?: string | null;
  unreadNotifications?: number;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const brief: UserBrief = { fullName: userName, avatarUrl, unreadNotifications };

  return (
    <StudentUserContext.Provider value={brief}>
      <StudentMenuContext.Provider value={() => setSidebarOpen(true)}>
        <CacheManager />
        <div className="flex min-h-screen bg-background">
          <StudentSidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            userName={userName}
            avatarUrl={avatarUrl}
            isSubscribed={isSubscribed}
            agentStatus={agentStatus}
          />
          <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
            <main className="flex-1">{children}</main>
          </div>
        </div>
      </StudentMenuContext.Provider>
    </StudentUserContext.Provider>
  );
}
