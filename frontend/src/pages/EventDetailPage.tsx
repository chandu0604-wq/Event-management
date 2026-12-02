import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  Flame,
  MapPin,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { EventItem, GalleryItem } from "../types";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function EventDetailPage() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const { user, pushToast } = useAuth();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [ev, gal] = await Promise.all([
        api.get<EventItem>(`/api/events/${id}`),
        api.get<GalleryItem[]>(`/api/gallery?event_id=${id}&approved_only=true`),
      ]);
      setEvent(ev);
      setGallery(gal);
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleRegister = async () => {
    if (!event) return;
    if (!user) {
      navigate("/login");
      return;
    }
    setBusy(true);
    try {
      if (event.is_registered) {
        await api.del(`/api/events/${event.id}/register`);
        pushToast({ title: "Cancelled", message: `Registration cancelled for ${event.name}` });
      } else {
        await api.post(`/api/events/${event.id}/register`);
        pushToast({ title: "Confirmed!", message: `Registered for ${event.name}`, tone: "success" });
      }
      await load();
    } catch (err) {
      pushToast({
        title: "Action failed",
        message: err instanceof Error ? err.message : "Could not update registration",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="glass-card h-96 animate-pulse bg-white/5" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-3xl font-bold text-white">Event Not Found</h1>
        <Link to="/discover">
          <Button variant="secondary">Back to Discovery</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Link
        to="/discover"
        className="min-h-[44px] inline-flex items-center gap-2 text-slate-300 hover:text-white font-medium"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Events
      </Link>

      <div className="glass-panel rounded-3xl overflow-hidden">
        {event.banner_url && (
          <div className="aspect-[21/9] w-full bg-surface overflow-hidden">
            <img src={event.banner_url} alt={event.name} className="w-full h-full object-cover" />
          </div>
        )}

        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="violet">{event.type.replace("_", " ")}</Badge>
            {event.dept_name && <Badge tone="blue">{event.dept_name}</Badge>}
            {event.closing_soon && (
              <Badge tone="rose">
                <Flame className="w-3.5 h-3.5" /> Closing Soon
              </Badge>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{event.name}</h1>
              <p className="text-slate-300 text-lg leading-relaxed">{event.description}</p>
            </div>

            <div className="flex flex-col gap-3 min-w-[240px]">
              <Button
                variant={event.is_registered ? "danger" : "primary"}
                loading={busy}
                disabled={!event.is_registered && event.spots_left === 0}
                onClick={handleToggleRegister}
              >
                {event.is_registered
                  ? "Cancel Registration"
                  : event.spots_left === 0
                  ? "Event Full"
                  : "Register Now"}
              </Button>
              {event.hackathon_id && (
                <Link to={`/hackathons?id=${event.hackathon_id}`}>
                  <Button variant="violet" className="w-full" icon={<Trophy className="w-4 h-4" />}>
                    Open Hackathon Portal
                  </Button>
                </Link>
              )}
              {event.type === "hackathon" && user && (
                <Link to="/dashboard/teams">
                  <Button variant="secondary" className="w-full" icon={<Users className="w-4 h-4" />}>
                    Manage Hackathon Team
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/10">
            <Card className="p-4">
              <p className="text-xs text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-electric-400" /> Date
              </p>
              <p className="text-base font-bold text-white mt-1">{event.event_date}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-violet-400" /> Time Window
              </p>
              <p className="text-base font-bold text-white mt-1">
                {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-electric-400" /> Venue
              </p>
              <p className="text-base font-bold text-white mt-1">{event.venue_name}</p>
              <p className="text-xs text-slate-400 mt-0.5">{event.venue_location}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-emerald-400" /> Capacity
              </p>
              <p className="text-base font-bold text-white mt-1">
                {event.registered_count} / {event.capacity}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{event.spots_left} seats remaining</p>
            </Card>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-400 pt-2">
            <span className="inline-flex items-center gap-2">
              <Building2 className="w-4 h-4 text-electric-400" />
              {event.college_name}
            </span>
            <span>Organized by {event.organizer_name}</span>
            <span>Registration closes: {new Date(event.registration_deadline).toLocaleString()}</span>
          </div>
        </div>
      </div>

      {gallery.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-white">Event Gallery</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gallery.map((g) => (
              <Card key={g.id} className="p-3 space-y-2">
                <img src={g.media_url} alt={g.caption || event.name} className="rounded-xl w-full aspect-video object-cover" />
                {g.caption && <p className="text-sm text-slate-300 px-1">{g.caption}</p>}
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
