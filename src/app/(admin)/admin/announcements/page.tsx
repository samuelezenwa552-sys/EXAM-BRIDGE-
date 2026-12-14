import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import NotificationComposer from "@/components/admin/NotificationComposer";

export const dynamic = "force-dynamic";
export default function AdminAnnouncementsPage() {
  return <div><AdminHeader title="Announcements" subtitle="Send a message to students, agents or both" /><div className="mx-auto max-w-2xl px-4 py-5 sm:px-6"><Card><div className="mb-4"><h2 className="font-heading text-lg font-bold">New announcement</h2><p className="mt-1 text-sm text-text-secondary">Choose the audience. A person with both student and agent access will see messages intended for either role.</p></div><NotificationComposer /></Card></div></div>;
}
