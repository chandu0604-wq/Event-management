import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, MapPin, Ticket, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { RegistrationItem } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";

export function StudentRegistrationsPage() {
  const [regs, setRegs] = useState<RegistrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { pushToast } = useAuth();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<RegistrationItem[]>("/api/events/my/registrations");
      setRegs(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (eventId: number, eventName?: string | null) => {
    try {
      await api.del(`/api/events/${eventId}/register`);
      pushToast({ title: "Cancelled", message: `Cancelled registration for ${eventName || "event"}` });
      await load();
    } catch (err) {
      pushToast({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not cancel registration",
        tone: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Registration History</h1>
          <p className="text-slate-400">Your upcoming and attended events across Sapthagiri NPS University.</p>
        </div>
        <Link to="/discover">
          <Button variant="primary" icon={<Ticket className="w-4 h-4" />}>
            Discover More Events
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="glass-card h-48 animate-pulse bg-white/5" />
      ) : regs.length === 0 ? (
        <Card className="text-center py-12 space-y-3">
          <p className="text-lg font-semibold text-white">No registrations yet</p>
          <p className="text-slate-400">Browse workshops and hackathons to reserve your seat.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {regs.map((r) => (
            <Card key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/events/${r.event_id}`} className="text-lg font-bold text-white hover:text-electric-400">
                    {r.event_name}
                  </Link>
                  <Badge
                    tone={
                      r.status === "attended" ? "emerald" : r.status === "cancelled" ? "rose" : "blue"
                    }
                  >
                    {r.status}
                  </Badge>
                  {r.team_name && <Badge tone="violet">Team: {r.team_name}</Badge>}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm text-slate-400">
                  {r.event_date && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-electric-400" /> {r.event_date}
                    </span>
                  )}
                  {r.venue_name && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-violet-400" /> {r.venue_name}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link to={`/events/${r.event_id}`}>
                  <Button variant="secondary">View Event</Button>
                </Link>
                {r.status === "registered" && (
                  <Button
                    variant="ghost"
                    icon={<XCircle className="w-4 h-4 text-rose-400" />}
                    onClick={() => handleCancel(r.event_id, r.event_name)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
