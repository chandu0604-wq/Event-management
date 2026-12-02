import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, MailPlus, Plus, Users, X } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { EventItem, EventListResponse, Team } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, Select } from "../../components/ui/Input";

const createTeamSchema = z.object({
  name: z.string().min(2, "Team name must be at least 2 characters").max(120),
  event_id: z.coerce.number().min(1, "Select an event"),
});
type CreateTeamForm = z.infer<typeof createTeamSchema>;

export function TeamsPage() {
  const { user, pushToast } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [pendingInvites, setPendingInvites] = useState<Team[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [inviteInputs, setInviteInputs] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [myRes, evRes] = await Promise.all([
        api.get<{ teams: Team[]; pending_invites: Team[] }>("/api/teams/my"),
        api.get<EventListResponse>("/api/events?type=hackathon&limit=50"),
      ]);
      setTeams(myRes.teams);
      setPendingInvites(myRes.pending_invites);
      setEvents(evRes.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTeamForm>({
    resolver: zodResolver(createTeamSchema),
  });

  const onCreateTeam = async (data: CreateTeamForm) => {
    try {
      await api.post("/api/teams", data);
      pushToast({ title: "Team Created", message: `Team '${data.name}' is ready!`, tone: "success" });
      reset();
      await load();
    } catch (err) {
      pushToast({
        title: "Could not create team",
        message: err instanceof Error ? err.message : "Error creating team",
        tone: "error",
      });
    }
  };

  const handleInvite = async (teamId: number) => {
    const ident = (inviteInputs[teamId] || "").trim();
    if (!ident) return;
    try {
      await api.post(`/api/teams/${teamId}/invite`, { identifier: ident });
      pushToast({ title: "Invitation Sent", message: `Invited ${ident}`, tone: "success" });
      setInviteInputs((prev) => ({ ...prev, [teamId]: "" }));
      await load();
    } catch (err) {
      pushToast({
        title: "Invite failed",
        message: err instanceof Error ? err.message : "Could not send invite",
        tone: "error",
      });
    }
  };

  const handleRespond = async (teamId: number, accept: boolean) => {
    try {
      await api.post(`/api/teams/${teamId}/respond`, { accept });
      pushToast({
        title: accept ? "Invite Accepted" : "Invite Declined",
        message: accept ? "You joined the team and are registered for the event." : "Invitation declined.",
        tone: accept ? "success" : "info",
      });
      await load();
    } catch (err) {
      pushToast({
        title: "Action failed",
        message: err instanceof Error ? err.message : "Could not respond",
        tone: "error",
      });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-white">Teams &amp; Invitations</h1>
        <p className="text-slate-400">Create hackathon squads, invite teammates by USN or email, and manage invites.</p>
      </div>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white">Pending Team Invitations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingInvites.map((team) => (
              <Card key={team.id} className="p-5 border-electric-500/40 bg-electric-500/5 space-y-4">
                <div>
                  <Badge tone="blue">Pending Invite</Badge>
                  <h3 className="text-xl font-bold text-white mt-2">{team.name}</h3>
                  <p className="text-sm text-slate-300">
                    Event: <span className="font-semibold text-white">{team.event_name}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Led by {team.leader_name}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    onClick={() => handleRespond(team.id, true)}
                    icon={<Check className="w-4 h-4" />}
                    className="flex-1"
                  >
                    Accept
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleRespond(team.id, false)}
                    icon={<X className="w-4 h-4" />}
                    className="flex-1"
                  >
                    Decline
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Create New Team */}
      <Card className="p-6 space-y-4">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Plus className="w-5 h-5 text-electric-400" />
          Form a New Hackathon Team
        </h2>
        <form onSubmit={handleSubmit(onCreateTeam)} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end" noValidate>
          <Input
            label="Team Name"
            placeholder="e.g. NeuralKnights"
            error={errors.name?.message}
            {...register("name")}
          />
          <Select label="Hackathon Event" error={errors.event_id?.message} {...register("event_id")}>
            <option value="">Select Hackathon…</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="violet" loading={isSubmitting}>
            Create Team
          </Button>
        </form>
      </Card>

      {/* Active Teams */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">My Active Teams</h2>
        {loading ? (
          <div className="glass-card h-44 animate-pulse bg-white/5" />
        ) : teams.length === 0 ? (
          <Card className="text-center py-10">
            <p className="text-slate-300">You haven't joined any teams yet.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {teams.map((team) => {
              const isLeader = team.leader_id === user?.id;
              return (
                <Card key={team.id} className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Users className="w-5 h-5 text-electric-400" />
                        <h3 className="text-xl font-bold text-white">{team.name}</h3>
                      </div>
                      <p className="text-sm text-slate-400 mt-1">{team.event_name}</p>
                    </div>
                    <Badge tone={isLeader ? "violet" : "blue"}>{isLeader ? "Leader" : "Member"}</Badge>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Roster</p>
                    {team.members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 bg-white/5 rounded-xl px-3.5 py-2.5 border border-white/10"
                      >
                        <div>
                          <p className="text-sm font-semibold text-white">{m.full_name}</p>
                          <p className="text-xs text-slate-400">
                            {m.roll_no || m.email} {m.dept_code ? `• ${m.dept_code}` : ""}
                          </p>
                        </div>
                        <Badge
                          tone={
                            m.invite_status === "accepted"
                              ? "emerald"
                              : m.invite_status === "pending"
                              ? "amber"
                              : "rose"
                          }
                        >
                          {m.invite_status}
                        </Badge>
                      </div>
                    ))}
                  </div>

                  {isLeader && (
                    <div className="pt-2 border-t border-white/10 flex gap-2">
                      <input
                        type="text"
                        aria-label={`Invite teammate to ${team.name}`}
                        placeholder="Invite by USN (1SG23AI014) or email"
                        value={inviteInputs[team.id] || ""}
                        onChange={(e) => setInviteInputs((p) => ({ ...p, [team.id]: e.target.value }))}
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-surface border border-white/15 text-sm text-white placeholder:text-slate-500"
                      />
                      <Button
                        variant="primary"
                        onClick={() => handleInvite(team.id)}
                        icon={<MailPlus className="w-4 h-4" />}
                      >
                        Invite
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
