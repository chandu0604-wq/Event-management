import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ExternalLink, Gavel, Star } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { HackathonDetail, SubmissionItem } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, Textarea } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

const scoreSchema = z.object({
  innovation_score: z.coerce.number().min(0).max(25),
  technical_score: z.coerce.number().min(0).max(25),
  impact_score: z.coerce.number().min(0).max(25),
  presentation_score: z.coerce.number().min(0).max(25),
  feedback: z.string().max(1000).optional(),
});
type ScoreForm = z.infer<typeof scoreSchema>;

export function JudgingPage() {
  const { pushToast } = useAuth();
  const [hackathons, setHackathons] = useState<HackathonDetail[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [scoringSub, setScoringSub] = useState<SubmissionItem | null>(null);

  useEffect(() => {
    api.get<HackathonDetail[]>("/api/hackathons").then((list) => {
      setHackathons(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
  }, []);

  const loadSubs = useCallback(async () => {
    if (!selectedId) return;
    const data = await api.get<SubmissionItem[]>(`/api/hackathons/${selectedId}/submissions`);
    setSubmissions(data);
  }, [selectedId]);

  useEffect(() => {
    loadSubs();
  }, [loadSubs]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ScoreForm>({
    resolver: zodResolver(scoreSchema),
    defaultValues: {
      innovation_score: 20,
      technical_score: 20,
      impact_score: 20,
      presentation_score: 20,
    },
  });

  const onSubmitScore = async (data: ScoreForm) => {
    if (!scoringSub) return;
    try {
      await api.post(`/api/hackathons/submissions/${scoringSub.id}/score`, data);
      pushToast({
        title: "Score Recorded",
        message: `Leaderboard updated for '${scoringSub.title}'.`,
        tone: "success",
      });
      setScoringSub(null);
      reset();
      await loadSubs();
    } catch (err) {
      pushToast({
        title: "Error saving score",
        message: err instanceof Error ? err.message : "Could not score submission",
        tone: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white flex items-center gap-2">
          <Gavel className="w-7 h-7 text-violet-400" />
          Hackathon Judging Console
        </h1>
        <p className="text-slate-400">
          Faculty &amp; Organizer rubric evaluation (100 points) feeding the real-time leaderboard.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {hackathons.map((h) => (
          <Button
            key={h.id}
            variant={selectedId === h.id ? "primary" : "secondary"}
            onClick={() => setSelectedId(h.id)}
          >
            {h.event_name}
          </Button>
        ))}
      </div>

      {submissions.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-slate-300">No submissions yet for this hackathon.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {submissions.map((sub) => (
            <Card key={sub.id} className="p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="blue">{sub.team_name}</Badge>
                  {sub.average_score !== null && sub.average_score !== undefined ? (
                    <Badge tone="emerald">Avg: {sub.average_score}/100 ({sub.scores_count})</Badge>
                  ) : (
                    <Badge tone="amber">Awaiting Score</Badge>
                  )}
                </div>
                <h2 className="text-xl font-bold text-white">{sub.title}</h2>
                {sub.problem_code && (
                  <p className="text-xs font-semibold text-violet-400">
                    {sub.problem_code}: {sub.problem_title}
                  </p>
                )}
                <p className="text-sm text-slate-300">{sub.description}</p>
                <div className="flex flex-wrap gap-3 pt-1 text-sm">
                  <a
                    href={sub.github_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-electric-400 hover:underline inline-flex items-center gap-1"
                  >
                    GitHub Repository <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {sub.presentation_url && (
                    <a
                      href={sub.presentation_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-violet-400 hover:underline inline-flex items-center gap-1"
                    >
                      Slides <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <Button
                variant="violet"
                icon={<Star className="w-4 h-4" />}
                onClick={() => setScoringSub(sub)}
                className="w-full"
              >
                Enter / Update Judge Score
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(scoringSub)}
        onClose={() => setScoringSub(null)}
        title={`Evaluate: ${scoringSub?.title || ""}`}
      >
        <form onSubmit={handleSubmit(onSubmitScore)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Innovation (0–25)"
              type="number"
              step="0.5"
              error={errors.innovation_score?.message}
              {...register("innovation_score")}
            />
            <Input
              label="Technical Depth (0–25)"
              type="number"
              step="0.5"
              error={errors.technical_score?.message}
              {...register("technical_score")}
            />
            <Input
              label="Campus/Social Impact (0–25)"
              type="number"
              step="0.5"
              error={errors.impact_score?.message}
              {...register("impact_score")}
            />
            <Input
              label="Presentation (0–25)"
              type="number"
              step="0.5"
              error={errors.presentation_score?.message}
              {...register("presentation_score")}
            />
          </div>
          <Textarea label="Judge Feedback" error={errors.feedback?.message} {...register("feedback")} />
          <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
            Submit Evaluation
          </Button>
        </form>
      </Modal>
    </div>
  );
}
