import { Link } from "react-router-dom";
import { Calendar, Clock, Flame, MapPin, Users } from "lucide-react";
import type { EventItem } from "../../types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";

const typeTone: Record<string, "blue" | "violet" | "emerald" | "amber" | "rose"> = {
  hackathon: "violet",
  workshop: "blue",
  tech_talk: "emerald",
  symposium: "amber",
  seminar: "blue",
  cultural: "rose",
};

export function EventCard({
  event,
  onRegister,
  registering = false,
}: {
  event: EventItem;
  onRegister?: (event: EventItem) => void;
  registering?: boolean;
}) {
  const fillPct = Math.min(100, Math.round((event.registered_count / event.capacity) * 100));

  return (
    <article className="glass-card overflow-hidden flex flex-col justify-between hover:border-electric-500/40 transition-all duration-200 group">
      <div>
        <Link to={`/events/${event.id}`} className="block relative aspect-[16/9] overflow-hidden bg-surface">
          {event.banner_url ? (
            <img
              src={event.banner_url}
              alt={event.name}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-electric-600/30 to-violet-600/30" />
          )}
          <div className="absolute top-3 left-3 flex flex-wrap gap-2">
            <Badge tone={typeTone[event.type] || "blue"}>{event.type.replace("_", " ")}</Badge>
            {event.dept_code && <Badge tone="slate">{event.dept_code}</Badge>}
          </div>
          {event.closing_soon && (
            <div className="absolute top-3 right-3">
              <Badge tone="rose" className="shadow-lg">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                Closing Soon
              </Badge>
            </div>
          )}
        </Link>

        <div className="p-5 space-y-3">
          <Link to={`/events/${event.id}`} className="block">
            <h3 className="text-xl font-bold text-white group-hover:text-electric-400 transition-colors line-clamp-2">
              {event.name}
            </h3>
          </Link>
          <p className="text-sm text-slate-400 line-clamp-2">{event.description}</p>

          <div className="space-y-1.5 text-sm text-slate-300 pt-1">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-electric-400 shrink-0" aria-hidden="true" />
              <span>{event.event_date}</span>
              <span className="text-slate-500">•</span>
              <Clock className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
              <span>
                {event.start_time.slice(0, 5)} – {event.end_time.slice(0, 5)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-electric-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{event.venue_name}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-5 pb-5 pt-2 space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-electric-400" aria-hidden="true" />
              {event.registered_count} / {event.capacity} registered
            </span>
            <span>{event.spots_left} spots left</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-electric-500 to-violet-500"
              style={{ width: `${fillPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link to={`/events/${event.id}`} className="flex-1">
            <Button variant="secondary" className="w-full">
              Details
            </Button>
          </Link>
          {onRegister && (
            <Button
              variant={event.is_registered ? "secondary" : "primary"}
              disabled={event.is_registered || event.spots_left === 0}
              loading={registering}
              onClick={() => onRegister(event)}
              className="flex-1"
            >
              {event.is_registered ? "Registered" : event.spots_left === 0 ? "Full" : "Register"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
