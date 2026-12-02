import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Award, CalendarPlus, CheckCircle2, Download, Edit3, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type {
  College,
  Department,
  EventItem,
  EventListResponse,
  RegistrationItem,
  Venue,
} from "../../types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

const eventSchema = z.object({
  name: z.string().min(3, "Event name is required"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  type: z.enum(["hackathon", "workshop", "seminar", "symposium", "tech_talk", "cultural"]),
  event_date: z.string().min(1, "Event date is required"),
  start_time: z.string().min(1, "Start time is required"),
  end_time: z.string().min(1, "End time is required"),
  registration_deadline: z.string().min(1, "Registration deadline is required"),
  venue_id: z.coerce.number().min(1, "Select a venue"),
  capacity: z.coerce.number().min(1, "Capacity must be > 0"),
  college_id: z.coerce.number().min(1, "Select college"),
  dept_id: z.coerce.number().min(1, "Select department"),
});
type EventForm = z.infer<typeof eventSchema>;

export function OrganizerStudioPage() {
  const { pushToast } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [participants, setParticipants] = useState<RegistrationItem[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<EventItem | null>(null);
  const [conflictMsg, setConflictMsg] = useState("");

  const loadBase = useCallback(async () => {
    const [evRes, cols, depts, vens] = await Promise.all([
      api.get<EventListResponse>("/api/events?limit=50&organizer_only=true"),
      api.get<College[]>("/api/meta/colleges"),
      api.get<Department[]>("/api/meta/departments"),
      api.get<Venue[]>("/api/meta/venues"),
    ]);
    setEvents(evRes.items);
    setColleges(cols);
    setDepartments(depts);
    setVenues(vens);
    if (evRes.items.length > 0 && !selectedEvent) {
      setSelectedEvent(evRes.items[0]);
    }
  }, [selectedEvent]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadParticipants = useCallback(async () => {
    if (!selectedEvent) return;
    try {
      const list = await api.get<RegistrationItem[]>(`/api/events/${selectedEvent.id}/participants`);
      setParticipants(list);
    } catch {
      setParticipants([]);
    }
  }, [selectedEvent]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EventForm>({
    resolver: zodResolver(eventSchema),
    defaultValues: { type: "workshop", capacity: 100 },
  });

  const onCreateEvent = async (data: EventForm) => {
    setConflictMsg("");
    try {
      const created = await api.post<EventItem>("/api/events", {
        ...data,
        start_time: data.start_time.length === 5 ? `${data.start_time}:00` : data.start_time,
        end_time: data.end_time.length === 5 ? `${data.end_time}:00` : data.end_time,
        registration_deadline: new Date(data.registration_deadline).toISOString(),
      });
      pushToast({ title: "Event Created", message: `'${created.name}' published cleanly!`, tone: "success" });
      reset();
      setCreateOpen(false);
      setSelectedEvent(created);
      await loadBase();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create event";
      setConflictMsg(msg);
      pushToast({ title: "Scheduling Blocked", message: msg, tone: "error" });
    }
  };

  const handleScheduleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editEvent) return;
    const form = new FormData(e.currentTarget);
    const event_date = String(form.get("event_date"));
    const start_time = String(form.get("start_time"));
    const end_time = String(form.get("end_time"));
    const venue_id = Number(form.get("venue_id"));
    setConflictMsg("");
    try {
      const updated = await api.patch<EventItem>(`/api/events/${editEvent.id}`, {
        event_date,
        start_time: start_time.length === 5 ? `${start_time}:00` : start_time,
        end_time: end_time.length === 5 ? `${end_time}:00` : end_time,
        venue_id,
      });
      pushToast({
        title: "Schedule Updated",
        message: "All registered participants notified in real time.",
        tone: "success",
      });
      setEditEvent(null);
      setSelectedEvent(updated);
      await loadBase();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Conflict updating schedule";
      setConflictMsg(msg);
      pushToast({ title: "Update blocked", message: msg, tone: "error" });
    }
  };

  const handleExportCsv = async () => {
    if (!selectedEvent) return;
    await api.downloadBlob(
      `/api/events/${selectedEvent.id}/export-csv`,
      `campusx_event_${selectedEvent.id}_participants.csv`
    );
    pushToast({ title: "CSV Exported", message: "Participant roster downloaded.", tone: "success" });
  };

  const handleMarkAttended = async (regId: number) => {
    if (!selectedEvent) return;
    await api.patch(`/api/events/${selectedEvent.id}/participants/${regId}/attend`);
    pushToast({ title: "Attendance Marked", message: "Participant marked as attended.", tone: "success" });
    await loadParticipants();
  };

  const handleIssueAllCerts = async () => {
    if (!selectedEvent) return;
    const res = await api.post<{ issued_count: number }>(`/api/certificates/event/${selectedEvent.id}/issue-all`);
    pushToast({
      title: "Certificates Issued",
      message: `${res.issued_count} new QR-verified certificates issued.`,
      tone: "success",
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Organizer Studio</h1>
          <p className="text-slate-400">
            Schedule conflict-free campus events, export CSV rosters, and issue QR certificates.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<CalendarPlus className="w-4 h-4" />}
          onClick={() => {
            setConflictMsg("");
            setCreateOpen(true);
          }}
        >
          Create Event
        </Button>
      </div>

      {/* Event Selector List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {events.map((ev) => {
          const active = selectedEvent?.id === ev.id;
          return (
            <Card
              key={ev.id}
              onClick={() => setSelectedEvent(ev)}
              className={`p-5 cursor-pointer space-y-2 ${
                active ? "border-electric-400 bg-electric-500/10" : "hover:border-white/25"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone="violet">{ev.type.replace("_", " ")}</Badge>
                <span className="text-xs text-slate-400">
                  {ev.registered_count}/{ev.capacity}
                </span>
              </div>
              <h2 className="font-bold text-white line-clamp-1">{ev.name}</h2>
              <p className="text-xs text-slate-400">
                {ev.event_date} • {ev.start_time.slice(0, 5)}–{ev.end_time.slice(0, 5)} • {ev.venue_name}
              </p>
            </Card>
          );
        })}
      </div>

      {/* Selected Event Management */}
      {selectedEvent && (
        <Card className="p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-2xl font-bold text-white">{selectedEvent.name}</h2>
              <p className="text-sm text-slate-400">
                {selectedEvent.event_date} ({selectedEvent.start_time.slice(0, 5)}–{selectedEvent.end_time.slice(0, 5)}) •{" "}
                {selectedEvent.venue_name}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<Edit3 className="w-4 h-4" />}
                onClick={() => {
                  setConflictMsg("");
                  setEditEvent(selectedEvent);
                }}
              >
                Reschedule
              </Button>
              <Button variant="violet" icon={<Award className="w-4 h-4" />} onClick={handleIssueAllCerts}>
                Issue All Certificates
              </Button>
              <Button variant="primary" icon={<Download className="w-4 h-4" />} onClick={handleExportCsv}>
                Export CSV
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-electric-400" />
              Registered Participants ({participants.length})
            </h3>
            {participants.length === 0 ? (
              <p className="text-slate-400 py-4">No active registrations yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 uppercase text-xs">
                      <th className="py-3 pr-4">Participant</th>
                      <th className="py-3 pr-4">Roll No</th>
                      <th className="py-3 pr-4">Dept</th>
                      <th className="py-3 pr-4">Team</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {participants.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-white">{p.user_name}</p>
                          <p className="text-xs text-slate-400">{p.user_email}</p>
                        </td>
                        <td className="py-3 pr-4 font-mono text-slate-300">{p.roll_no || "—"}</td>
                        <td className="py-3 pr-4 text-slate-300">{p.dept_code || "—"}</td>
                        <td className="py-3 pr-4 text-slate-300">{p.team_name || "Individual"}</td>
                        <td className="py-3 pr-4">
                          <Badge tone={p.status === "attended" ? "emerald" : "blue"}>{p.status}</Badge>
                        </td>
                        <td className="py-3 text-right">
                          {p.status !== "attended" && (
                            <Button
                              variant="secondary"
                              onClick={() => handleMarkAttended(p.id)}
                              icon={<CheckCircle2 className="w-4 h-4" />}
                            >
                              Mark Attended
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Create Event Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Event (Venue Conflict Protected)">
        <form onSubmit={handleSubmit(onCreateEvent)} className="space-y-4" noValidate>
          <Input label="Event Title" error={errors.name?.message} {...register("name")} />
          <Textarea label="Description" error={errors.description?.message} {...register("description")} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Category" error={errors.type?.message} {...register("type")}>
              <option value="workshop">Workshop</option>
              <option value="hackathon">Hackathon</option>
              <option value="tech_talk">Tech Talk</option>
              <option value="symposium">Symposium</option>
              <option value="seminar">Seminar</option>
              <option value="cultural">Cultural</option>
            </Select>
            <Input label="Capacity" type="number" error={errors.capacity?.message} {...register("capacity")} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Event Date" type="date" error={errors.event_date?.message} {...register("event_date")} />
            <Input label="Start Time" type="time" error={errors.start_time?.message} {...register("start_time")} />
            <Input label="End Time" type="time" error={errors.end_time?.message} {...register("end_time")} />
          </div>
          <Input
            label="Registration Deadline"
            type="datetime-local"
            error={errors.registration_deadline?.message}
            {...register("registration_deadline")}
          />
          <Select label="Venue (Double-Booking Checked)" error={errors.venue_id?.message} {...register("venue_id")}>
            <option value="">Select venue…</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} (Max {v.capacity})
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="College" error={errors.college_id?.message} {...register("college_id")}>
              <option value="">Select college…</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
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
          </div>

          {conflictMsg && (
            <p role="alert" className="text-sm text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded-xl p-3">
              {conflictMsg}
            </p>
          )}
          <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
            Publish Event
          </Button>
        </form>
      </Modal>

      {/* Edit Schedule Modal */}
      <Modal
        open={Boolean(editEvent)}
        onClose={() => setEditEvent(null)}
        title={`Reschedule: ${editEvent?.name || ""}`}
      >
        {editEvent && (
          <form onSubmit={handleScheduleUpdate} className="space-y-4">
            <Input label="New Date" name="event_date" type="date" defaultValue={editEvent.event_date} required />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Start Time"
                name="start_time"
                type="time"
                defaultValue={editEvent.start_time.slice(0, 5)}
                required
              />
              <Input
                label="End Time"
                name="end_time"
                type="time"
                defaultValue={editEvent.end_time.slice(0, 5)}
                required
              />
            </div>
            <Select label="Venue" name="venue_id" defaultValue={editEvent.venue_id}>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} (Max {v.capacity})
                </option>
              ))}
            </Select>
            {conflictMsg && (
              <p role="alert" className="text-sm text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded-xl p-3">
                {conflictMsg}
              </p>
            )}
            <Button type="submit" variant="primary" className="w-full">
              Save &amp; Notify Registered Students
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
