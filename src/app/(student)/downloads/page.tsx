import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Student downloads are temporarily disabled.
 * Keep this route file so the feature can be restored deliberately later.
 */
export default function DownloadsPage(): never {
  notFound();
}
