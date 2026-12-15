import DocumentViewerSecure from "@/components/student/DocumentViewerSecure";

export default function DocumentMaterialCard({
  material,
}: {
  material: { id: string; title: string; type: string };
}) {
  return (
    <DocumentViewerSecure
      material={{
        id: material.id,
        title: material.title,
        source: null,
      }}
    />
  );
}
