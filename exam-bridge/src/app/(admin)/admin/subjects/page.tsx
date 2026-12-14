"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import { useAdminMenu } from "@/components/admin/AdminMenuContext";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  createSubject,
  updateSubject,
  deleteSubject,
  reorderSubject,
  requestSubjectCoverUploadUrl,
  setSubjectCover,
  removeSubjectCover,
} from "@/lib/actions/admin/subjects";
import { getCoverSignedUrl } from "@/lib/actions/student/materials";

type SubjectRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  order_index: number;
  topic_count?: number;
  cover_url?: string | null;
};

export default function AdminSubjectsPage() {
  const openMenu = useAdminMenu();
  const { showToast } = useToast();
  const [rows, setRows] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<SubjectRow | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [existingCoverPath, setExistingCoverPath] = useState<string | null>(null);
  const [removeCoverFlag, setRemoveCoverFlag] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subjects", { cache: "no-store" });
      if (res.ok) {
        setRows(await res.json());
      } else {
        setRows([]);
      }
    } catch {
      setRows([]);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setCoverFile(null);
    setCoverPreview(null);
    setExistingCoverPath(null);
    setRemoveCoverFlag(false);
    setModal(true);
  }

  async function openEdit(s: SubjectRow) {
    setEditing(s);
    setName(s.name);
    setDescription(s.description || "");
    setCoverFile(null);
    setRemoveCoverFlag(false);
    setExistingCoverPath(s.cover_url || null);
    setCoverPreview(null);
    if (s.cover_url) {
      const signed = await getCoverSignedUrl(s.cover_url);
      if ("url" in signed) setCoverPreview(signed.url);
    }
    setModal(true);
  }

  function onPickCover(file: File | null) {
    setCoverFile(file);
    setRemoveCoverFlag(false);
    if (file) {
      setCoverPreview(URL.createObjectURL(file));
    } else if (existingCoverPath) {
      void getCoverSignedUrl(existingCoverPath).then((r) => {
        if ("url" in r) setCoverPreview(r.url);
        else setCoverPreview(null);
      });
    } else {
      setCoverPreview(null);
    }
  }

  function handleSave() {
    const fd = new FormData();
    fd.set("name", name);
    fd.set("description", description);
    if (editing) fd.set("id", editing.id);

    startTransition(async () => {
      const res = editing ? await updateSubject(fd) : await createSubject(fd);
      if (!res.success) {
        showToast(res.error || "Failed", "error");
        return;
      }

      // Cover after subject exists (create needs id from reload for new subjects)
      let subjectId = editing?.id;
      if (!subjectId) {
        await load();
        // find by name (best-effort after create)
        const listRes = await fetch("/api/admin/subjects", { cache: "no-store" });
        if (listRes.ok) {
          const list = (await listRes.json()) as SubjectRow[];
          const found = list.find((x) => x.name === name.trim());
          subjectId = found?.id;
        }
      }

      if (subjectId && removeCoverFlag && existingCoverPath) {
        const rm = await removeSubjectCover(subjectId);
        if (!rm.success) {
          showToast(rm.error || "Could not remove cover", "error");
        }
      } else if (subjectId && coverFile) {
        const meta = await requestSubjectCoverUploadUrl({
          subjectId,
          fileName: coverFile.name,
          contentType: coverFile.type || "image/jpeg",
          size: coverFile.size,
        });
        if ("error" in meta) {
          showToast(meta.error, "error");
          // name/description already saved
        } else {
          try {
            const put = await fetch(meta.signedUrl, {
              method: "PUT",
              headers: { "Content-Type": coverFile.type || "image/jpeg" },
              body: coverFile,
            });
            if (!put.ok) {
              showToast("Cover upload failed", "error");
            } else {
              const set = await setSubjectCover({
                subjectId,
                path: meta.path,
              });
              if (!set.success) {
                showToast(set.error || "Could not save cover path", "error");
              }
            }
          } catch {
            showToast("Cover upload failed", "error");
          }
        }
      }

      showToast(editing ? "Subject updated" : "Subject created", "success");
      setModal(false);
      await load();
    });
  }

  return (
    <div>
      <AdminHeader
        title="Subjects"
        subtitle={`${rows.length} subjects`}
        onMenuClick={openMenu}
        actions={
          <Button size="sm" onClick={openCreate}>
            Add subject
          </Button>
        }
      />
      <div className="px-4 sm:px-6 py-5 max-w-4xl mx-auto space-y-3">
        {loading && (
          <p className="text-sm text-text-muted text-center py-8">Loading…</p>
        )}
        {!loading && rows.length === 0 && (
          <Card className="text-center py-10">
            <p className="text-text-muted text-sm">
              Nothing here yet. Add your first subject.
            </p>
            <Button className="mt-4" size="sm" onClick={openCreate}>
              Add subject
            </Button>
          </Card>
        )}
        {rows.map((s) => (
          <Card
            key={s.id}
            className="flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <div className="flex-1 min-w-0">
              <h3 className="font-heading font-semibold text-text-primary">
                {s.name}
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                /{s.slug} · {s.topic_count ?? 0} topics · order #{s.order_index}
                {s.cover_url ? " · has cover" : ""}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Link href={`/admin/subjects/${s.id}/topics`}>
                <Button size="sm" variant="outline">
                  Topics
                </Button>
              </Link>
              <Link href={`/admin/subjects/${s.id}/cbt`}>
                <Button size="sm" variant="ghost">
                  General CBT
                </Button>
              </Link>
              <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  startTransition(async () => {
                    await reorderSubject(s.id, "up");
                    await load();
                  })
                }
              >
                ↑
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  startTransition(async () => {
                    await reorderSubject(s.id, "down");
                    await load();
                  })
                }
              >
                ↓
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-error"
                onClick={() => setDeleteId(s.id)}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? "Edit subject" : "Add subject"}
      >
        <div className="space-y-4">
          <Input
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              Cover image
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="block w-full text-sm"
              onChange={(e) => onPickCover(e.target.files?.[0] || null)}
            />
            {coverPreview && !removeCoverFlag && (
              <div className="mt-2 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreview}
                  alt="Cover preview"
                  className="w-24 h-16 object-cover rounded-lg border border-border"
                />
                {editing && existingCoverPath && (
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      setRemoveCoverFlag(true);
                      setCoverFile(null);
                      setCoverPreview(null);
                    }}
                  >
                    Remove cover
                  </Button>
                )}
              </div>
            )}
            {removeCoverFlag && (
              <p className="text-xs text-text-muted mt-1">
                Cover will be removed on save.
              </p>
            )}
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button loading={pending} onClick={handleSave}>
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete subject?"
        message="Topics and materials under this subject may be affected."
        confirmLabel="Delete"
        danger
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (!deleteId) return;
          startTransition(async () => {
            const res = await deleteSubject(deleteId);
            setDeleteId(null);
            if (!res.success) showToast(res.error || "Failed", "error");
            else {
              showToast("Subject deleted", "success");
              await load();
            }
          });
        }}
      />
    </div>
  );
}
