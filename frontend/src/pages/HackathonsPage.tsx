import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Code2, ExternalLink, GitBranch, Medal, Rocket, Trophy } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { HackathonDetail, LeaderboardEntry, SubmissionItem, Team } from "../types";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input, Select, Textarea } from "../components/ui/Input";

const submissionSchema = z.object({
  team_id: z.coerce.number().min(1, "Select your team"),
  problem_statement_id: z.coerce.number().optional(),
  title: z.string().min(3, "Project title must be at least 3 characters"),
  description: z.string().min(20, "Provide a concise technical description (20+ chars)"),
  github_url: z.string().url("Must be a valid GitHub URL (https://...)"),
  presentation_url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  demo_url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
});

type SubmissionForm = z.infer<typeof submissionSchema>;

export function HackathonsPage() {
  const [searchParams] = useSearchParams();
  const [hackathons, setHackathons] = useState<HackathonDetail[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tab, setTab] = useState<"problems" | "leaderboard" | "submit">("leaderboard");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [myTeams, setMyTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  const { user, pushToast } = useAuth();

  useEffect(() => {
    api
      .get<HackathonDetail[]>("/api/hackathons")
      .then((list) => {
        setHackathons(list);
        const paramId = Number(searchParams.get("id"));
        if (paramId && list.some((h) => h.id === paramId)) {
          setSelectedId(paramId);
        } else if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  const selectedHackathon = hackathons.find((h) => h.id === selectedId) || null;

  const loadHackathonData = useCallback(async () => {
    if (!selectedId) return;
    try {
      const [lb, subs] = await Promise.all([
        api.get<LeaderboardEntry[]>(`/api/hackathons/${selectedId}/leaderboard`),
        api.get<SubmissionItem[]>(`/api/hackathons/${selectedId}/submissions`),
      ]);
      setLeaderboard(lb);
      setSubmissions(subs);

      if (user) {
        const t = await api.get<{ teams: Team[] }>("/api/teams/my");
        setMyTeams(t.teams);
      }
    } catch {
      // ignore
    }
  }, [selectedId, user]);

  useEffect(() => {
    loadHackathonData();
  }, [loadHackathonData]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubmissionForm>({
    resolver: zodResolver(submissionSchema),
  });

  const onSubmitProject = async (data: SubmissionForm) => {
    if (!selectedHackathon) return;
    try {
      await api.post(`/api/hackathons/${selectedHackathon.id}/submissions`, {
        ...data,
        problem_statement_id: data.problem_statement_id || undefined,
        presentation_url: data.presentation_url || undefined,
        demo_url: data.demo_url || undefined,
      });
      pushToast({ title: "Project Submitted!", message: "Your submission is live for judging.", tone: "success" });
      reset();
      setTab("leaderboard");
      await loadHackathonData();
    } catch (err) {
      pushToast({
        title: "Submission error",
        message: err instanceof Error ? err.message : "Could not submit project",
        tone: "error",
      });
    }
  };

  const eligibleTeams = selectedHackathon
    ? myTeams.filter((t) => t.event_id === selectedHackathon.event_id)
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Badge tone="violet" className="mb-2">
            <Trophy className="w-3.5 h-3.5" /> Hackathon Arena
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Hackathons, Tracks &amp; Live Leaderboard</h1>
          <p className="text-slate-400 mt-1">
            Explore problem statements, submit GitHub repositories, and follow real-time judge evaluations.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass-card h-64 animate-pulse bg-white/5" />
      ) : hackathons.length === 0 ? (
        <Card>
          <p className="text-slate-300">No hackathons scheduled yet.</p>
        </Card>
      ) : (
        <>
          {/* Hackathon Selector Pills */}
          <div className="flex flex-wrap gap-3" role="tablist" aria-label="Select Hackathon">
            {hackathons.map((h) => {
              const active = h.id === selectedId;
              return (
                <button
                  key={h.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedId(h.id)}
                  className={`min-h-[44px] px-5 py-2.5 rounded-2xl border text-left transition-all ${
                    active
                      ? "bg-gradient-to-r from-electric-600/30 to-violet-600/30 border-electric-400 text-white shadow-glow"
                      : "bg-elevated/50 border-white/10 text-slate-300 hover:border-white/25"
                  }`}
                >
                  <p className="font-bold text-sm">{h.event_name}</p>
                  <p className="text-xs text-slate-400">
                    {h.event_date} • {h.submissions_count} submissions
                  </p>
                </button>
              );
            })}
          </div>

          {selectedHackathon && (
            <div className="space-y-6">
              <Card className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold text-white">{selectedHackathon.event_name}</h2>
                  <p className="text-sm text-slate-300">
                    {selectedHackathon.dept_name} • {selectedHackathon.venue_name} • Team size:{" "}
                    {selectedHackathon.min_team_size}–{selectedHackathon.max_team_size} members
                  </p>
                  {selectedHackathon.rules && (
                    <p className="text-sm text-slate-400 pt-1">{selectedHackathon.rules}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    variant={tab === "leaderboard" ? "primary" : "secondary"}
                    onClick={() => setTab("leaderboard")}
                    icon={<Medal className="w-4 h-4" />}
                  >
                    Leaderboard ({leaderboard.length})
                  </Button>
                  <Button
                    variant={tab === "problems" ? "primary" : "secondary"}
                    onClick={() => setTab("problems")}
                    icon={<Code2 className="w-4 h-4" />}
                  >
                    Problem Statements ({selectedHackathon.problem_statements.length})
                  </Button>
                  <Button
                    variant={tab === "submit" ? "violet" : "secondary"}
                    onClick={() => setTab("submit")}
                    icon={<Rocket className="w-4 h-4" />}
                  >
                    Submit Project
                  </Button>
                </div>
              </Card>

              {/* Tab: Dynamic Leaderboard */}
              {tab === "leaderboard" && (
                <div className="space-y-4">
                  {leaderboard.length === 0 ? (
                    <Card className="text-center py-12">
                      <p className="text-lg font-semibold text-white">No project submissions yet</p>
                      <p className="text-slate-400 mt-1">Be the first team to submit your repository!</p>
                    </Card>
                  ) : (
                    leaderboard.map((entry) => (
                      <Card key={entry.submission_id} className="p-6">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div
                              className={`w-12 h-12 rounded-2xl flex items-center justify-center font-display font-extrabold text-xl shrink-0 ${
                                entry.rank === 1
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                                  : entry.rank === 2
                                  ? "bg-slate-300/20 text-slate-200 border border-slate-300/40"
                                  : entry.rank === 3
                                  ? "bg-orange-500/20 text-orange-300 border border-orange-400/40"
                                  : "bg-white/5 text-slate-400 border border-white/10"
                              }`}
                            >
                              #{entry.rank}
                            </div>
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-xl font-bold text-white">{entry.project_title}</h3>
                                {entry.problem_code && <Badge tone="blue">{entry.problem_code}</Badge>}
                                {entry.track && <Badge tone="violet">{entry.track}</Badge>}
                              </div>
                              <p className="text-sm text-slate-300">
                                Team <span className="font-semibold text-white">{entry.team_name}</span> •{" "}
                                {entry.judges_count} judge evaluation{entry.judges_count === 1 ? "" : "s"}
                              </p>
                              <a
                                href={entry.github_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-sm text-electric-400 hover:text-electric-300 min-h-[36px]"
                              >
                                <GitBranch className="w-4 h-4" />
                                {entry.github_url}
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </div>

                          <div className="flex items-center gap-6 shrink-0">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                              {[
                                { k: "Innov", v: entry.innovation_avg },
                                { k: "Tech", v: entry.technical_avg },
                                { k: "Impact", v: entry.impact_avg },
                                { k: "Pitch", v: entry.presentation_avg },
                              ].map((m) => (
                                <div key={m.k} className="bg-white/5 rounded-xl px-3 py-2 border border-white/10">
                                  <p className="text-[11px] uppercase text-slate-400">{m.k}</p>
                                  <p className="text-sm font-bold text-white">{m.v}/25</p>
                                </div>
                              ))}
                            </div>
                            <div className="text-right">
                              <p className="text-xs uppercase text-slate-400 font-semibold">Score</p>
                              <p className="text-3xl font-extrabold gradient-text">
                                {entry.average_score.toFixed(1)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </Card>
                    ))
                  )}

                  {submissions.length > 0 && (
                    <div className="pt-4 space-y-3">
                      <h3 className="text-lg font-bold text-white">Submitted Repositories &amp; Demos</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {submissions.map((s) => (
                          <Card key={s.id} className="p-5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-bold text-white">{s.title}</h4>
                              <Badge tone="blue">{s.team_name}</Badge>
                            </div>
                            <p className="text-sm text-slate-300">{s.description}</p>
                            <div className="flex flex-wrap gap-3 pt-2 text-sm">
                              <a
                                href={s.github_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-electric-400 hover:underline inline-flex items-center gap-1"
                              >
                                GitHub Repo <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              {s.presentation_url && (
                                <a
                                  href={s.presentation_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-violet-400 hover:underline inline-flex items-center gap-1"
                                >
                                  Deck <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab: Problem Statements */}
              {tab === "problems" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {selectedHackathon.problem_statements.map((ps) => (
                    <Card key={ps.id} className="p-6 space-y-3 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone="blue">{ps.code}</Badge>
                          <Badge tone="violet">{ps.difficulty}</Badge>
                        </div>
                        <h3 className="text-xl font-bold text-white pt-1">{ps.title}</h3>
                        <p className="text-sm text-slate-300 leading-relaxed">{ps.description}</p>
                      </div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-electric-400 pt-2">
                        Track: {ps.track}
                      </p>
                    </Card>
                  ))}
                </div>
              )}

              {/* Tab: Project Submission Portal */}
              {tab === "submit" && (
                <Card className="p-6 sm:p-8 max-w-2xl">
                  {!user ? (
                    <p className="text-slate-300">Please sign in and form a team to submit your hackathon project.</p>
                  ) : eligibleTeams.length === 0 ? (
                    <div className="space-y-3">
                      <h3 className="text-xl font-bold text-white">No Team Found for This Hackathon</h3>
                      <p className="text-slate-300">
                        Create or join a team with at least {selectedHackathon.min_team_size} accepted members in{" "}
                        <span className="text-electric-400 font-semibold">Dashboard → Teams &amp; Invites</span> first.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit(onSubmitProject)} className="space-y-4" noValidate>
                      <h3 className="text-xl font-bold text-white">Hackathon Project Submission</h3>
                      <Select label="Select Your Team" error={errors.team_id?.message} {...register("team_id")}>
                        <option value="">Choose team…</option>
                        {eligibleTeams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.members.filter((m) => m.invite_status === "accepted").length} members)
                          </option>
                        ))}
                      </Select>

                      <Select
                        label="Problem Statement"
                        error={errors.problem_statement_id?.message}
                        {...register("problem_statement_id")}
                      >
                        <option value="">Open Innovation / Select Track…</option>
                        {selectedHackathon.problem_statements.map((ps) => (
                          <option key={ps.id} value={ps.id}>
                            {ps.code}: {ps.title}
                          </option>
                        ))}
                      </Select>

                      <Input
                        label="Project Title"
                        placeholder="e.g. GridPulse AI"
                        error={errors.title?.message}
                        {...register("title")}
                      />
                      <Textarea
                        label="Solution Description"
                        placeholder="Architecture, tech stack, and impact..."
                        error={errors.description?.message}
                        {...register("description")}
                      />
                      <Input
                        label="GitHub Repository URL"
                        placeholder="https://github.com/your-team/repo"
                        error={errors.github_url?.message}
                        {...register("github_url")}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="Presentation URL (Optional)"
                          placeholder="https://docs.google.com/presentation/..."
                          error={errors.presentation_url?.message}
                          {...register("presentation_url")}
                        />
                        <Input
                          label="Live Demo URL (Optional)"
                          placeholder="https://demo.example.com"
                          error={errors.demo_url?.message}
                          {...register("demo_url")}
                        />
                      </div>

                      <Button type="submit" variant="violet" loading={isSubmitting}>
                        Submit Project to Leaderboard
                      </Button>
                    </form>
                  )}
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
