import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award, Calendar, Ticket, TrendingUp, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { DashboardAnalytics } from "../../types";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";

const PIE_COLORS = ["#3B82F6", "#8B5CF6", "#06B6D4", "#10B981", "#F59E0B", "#EC4899"];

export function DashboardOverview() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DashboardAnalytics>("/api/analytics/dashboard")
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card h-28 animate-pulse bg-white/5" />
          ))}
        </div>
        <div className="glass-card h-80 animate-pulse bg-white/5" />
      </div>
    );
  }

  const s = data.summary;
  const isStudent = user?.role === "student";

  const kpis = isStudent
    ? [
        { label: "My Registrations", value: s.my_registrations, icon: Ticket, tone: "blue" as const },
        { label: "My Teams", value: s.my_teams, icon: Users, tone: "violet" as const },
        { label: "Earned Certificates", value: s.my_certificates, icon: Award, tone: "emerald" as const },
        { label: "Active Campus Events", value: s.total_events, icon: Calendar, tone: "blue" as const },
      ]
    : [
        { label: "Managed Events", value: s.total_events, icon: Calendar, tone: "blue" as const },
        { label: "Total Registrations", value: s.total_registrations, icon: Ticket, tone: "violet" as const },
        { label: "Capacity Fill Rate", value: `${s.overall_fill_rate}%`, icon: TrendingUp, tone: "emerald" as const },
        { label: "Active Users / Venues", value: `${s.total_users} / ${s.total_venues}`, icon: Users, tone: "blue" as const },
      ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Analytics &amp; Activity</h1>
          <p className="text-slate-400">Real-time Sapthagiri NPS University participation intelligence.</p>
        </div>
        <Badge tone="blue">{user?.role.replace("_", " ")} workspace</Badge>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-electric-500/15 border border-electric-500/30 flex items-center justify-center shrink-0">
              <k.icon className="w-6 h-6 text-electric-400" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-white">{k.value}</p>
              <p className="text-sm text-slate-400">{k.label}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-7 p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-white">Registrations vs. Capacity</h2>
            <p className="text-sm text-slate-400">Top campus events by participant turnout</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.reg_vs_capacity} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis tick={{ fill: "#94A3B8", fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B1120",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <Bar dataKey="registered" name="Registered" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="capacity" name="Capacity" fill="#8B5CF6" fillOpacity={0.35} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-5 p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-white">Event Mix by Category</h2>
            <p className="text-sm text-slate-400">Distribution across Hackathons, Workshops &amp; Talks</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.category_breakdown}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={4}
                >
                  {data.category_breakdown.map((entry, idx) => (
                    <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B1120",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "12px",
                    color: "#F8FAFC",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.category_breakdown.map((c, idx) => (
              <span key={c.category} className="inline-flex items-center gap-1.5 text-xs text-slate-300 bg-white/5 px-2.5 py-1 rounded-full">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                {c.category}: {c.count}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Department Participation Bar Chart */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white">Department Participation (CS, AI/ML, ISE &amp; More)</h2>
          <p className="text-sm text-slate-400">Events hosted and total registrations by department</p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.dept_stats}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="dept" tick={{ fill: "#94A3B8", fontSize: 12 }} />
              <YAxis tick={{ fill: "#94A3B8", fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0B1120",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "12px",
                  color: "#F8FAFC",
                }}
              />
              <Bar dataKey="registrations" name="Registrations" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              <Bar dataKey="events" name="Events" fill="#A78BFA" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
