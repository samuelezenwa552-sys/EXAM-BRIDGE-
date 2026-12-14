import { createClient } from "@/lib/supabase/server";

export type AdminMaterialRow = {
  id: string;
  topic_id: string;
  type: "video" | "pdf" | "image" | "summary_image" | "document";
  title: string;
  source: string | null;
  order_index: number;
  cover_url?: string | null;
  availability?: "held" | "released" | null;
};

export async function adminListMaterialsByTopic(topicId: string): Promise<AdminMaterialRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("materials")
    .select("*")
    .eq("topic_id", topicId)
    .order("order_index");
  return (data as AdminMaterialRow[]) || [];
}
