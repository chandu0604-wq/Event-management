import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ImagePlus, Images } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Department, EventItem, EventListResponse, GalleryItem } from "../types";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input, Select } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";

const gallerySchema = z.object({
  media_url: z.string().min(5, "Enter a valid image URL or /static path"),
  caption: z.string().min(3, "Caption is required").max(300),
  event_id: z.coerce.number().min(1, "Select an event"),
  dept_id: z.coerce.number().min(1, "Select a department"),
});

type GalleryForm = z.infer<typeof gallerySchema>;

export function GalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [deptFilter, setDeptFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const { user, pushToast } = useAuth();

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const qs = deptFilter ? `?dept_id=${deptFilter}&approved_only=true` : "?approved_only=true";
      const data = await api.get<GalleryItem[]>(`/api/gallery${qs}`);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [deptFilter]);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  useEffect(() => {
    Promise.all([
      api.get<Department[]>("/api/meta/departments"),
      api.get<EventListResponse>("/api/events?limit=50"),
    ])
      .then(([depts, evRes]) => {
        setDepartments(depts);
        setEvents(evRes.items);
      })
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GalleryForm>({
    resolver: zodResolver(gallerySchema),
  });

  const onSubmit = async (data: GalleryForm) => {
    try {
      const created = await api.post<GalleryItem>("/api/gallery", data);
      pushToast({
        title: created.admin_approved ? "Published!" : "Submitted for Approval",
        message: created.admin_approved
          ? "Media added to campus gallery."
          : "Pending Admin approval in Admin Console.",
        tone: "success",
      });
      reset();
      setModalOpen(false);
      await loadGallery();
    } catch (err) {
      pushToast({
        title: "Upload failed",
        message: err instanceof Error ? err.message : "Could not add media",
        tone: "error",
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="blue" className="mb-2">
            <Images className="w-3.5 h-3.5" /> Campus Moments
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Event Gallery</h1>
          <p className="text-slate-400 mt-1">
            Admin-curated highlights from Sapthagiri NPS University hackathons, labs, and cultural nights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter gallery by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="min-h-[44px] px-4 rounded-xl bg-surface border border-white/15 text-base text-white"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>

          {user && (
            <Button variant="primary" icon={<ImagePlus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
              Submit Photo
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-card h-72 animate-pulse bg-white/5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-slate-300">No approved gallery media for this filter yet.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <Card key={item.id} className="p-3 overflow-hidden space-y-3">
              <div className="aspect-video rounded-xl overflow-hidden bg-surface">
                <img src={item.media_url} alt={item.caption || "Campus event"} className="w-full h-full object-cover" />
              </div>
              <div className="px-2 pb-2 space-y-2">
                <div className="flex flex-wrap gap-2">
                  {item.dept_code && <Badge tone="blue">{item.dept_code}</Badge>}
                  {item.event_name && <Badge tone="slate">{item.event_name}</Badge>}
                </div>
                {item.caption && <p className="text-sm text-slate-200">{item.caption}</p>}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Submit Event Media">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Image URL"
            placeholder="https://... or /static/media/event_1.svg"
            error={errors.media_url?.message}
            {...register("media_url")}
          />
          <Input label="Caption" placeholder="Highlight from the event" error={errors.caption?.message} {...register("caption")} />
          <Select label="Event" error={errors.event_id?.message} {...register("event_id")}>
            <option value="">Select event…</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </Select>
          <Select label="Department" error={errors.dept_id?.message} {...register("dept_id")}>
            <option value="">Select department…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
            Submit Media
          </Button>
        </form>
      </Modal>
    </div>
  );
}
