import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Flame, RotateCcw, Search } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { College, Department, EventItem, EventListResponse } from "../types";
import { EventCard } from "../components/events/EventCard";
import { Button } from "../components/ui/Button";
import { Input, Select } from "../components/ui/Input";

export function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [colleges, setColleges] = useState<College[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [registeringId, setRegisteringId] = useState<number | null>(null);

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [type, setType] = useState(searchParams.get("type") || "");
  const [collegeId, setCollegeId] = useState(searchParams.get("college_id") || "");
  const [deptId, setDeptId] = useState(searchParams.get("dept_id") || "");
  const [dateFrom, setDateFrom] = useState(searchParams.get("date_from") || "");
  const [dateTo, setDateTo] = useState(searchParams.get("date_to") || "");
  const [closingSoon, setClosingSoon] = useState(searchParams.get("closing_soon") === "true");
  const [sort, setSort] = useState(searchParams.get("sort") || "date_asc");

  const { user, pushToast } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      api.get<College[]>("/api/meta/colleges"),
      api.get<Department[]>("/api/meta/departments"),
    ])
      .then(([cols, depts]) => {
        setColleges(cols);
        setDepartments(depts);
      })
      .catch(() => {});
  }, []);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (type) params.set("type", type);
      if (collegeId) params.set("college_id", collegeId);
      if (deptId) params.set("dept_id", deptId);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      if (closingSoon) params.set("closing_soon", "true");
      if (sort) params.set("sort", sort);
      params.set("limit", "48");

      const res = await api.get<EventListResponse>(`/api/events?${params.toString()}`);
      setEvents(res.items);
      setTotal(res.total);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [q, type, collegeId, deptId, dateFrom, dateTo, closingSoon, sort]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleReset = () => {
    setQ("");
    setType("");
    setCollegeId("");
    setDeptId("");
    setDateFrom("");
    setDateTo("");
    setClosingSoon(false);
    setSort("date_asc");
    setSearchParams({});
  };

  const handleRegister = async (event: EventItem) => {
    if (!user) {
      navigate("/login");
      return;
    }
    setRegisteringId(event.id);
    try {
      await api.post(`/api/events/${event.id}/register`);
      pushToast({ title: "Registered!", message: `Seat reserved for ${event.name}`, tone: "success" });
      await fetchEvents();
    } catch (err) {
      pushToast({
        title: "Could not register",
        message: err instanceof Error ? err.message : "Registration failed",
        tone: "error",
      });
    } finally {
      setRegisteringId(null);
    }
  };

  const filteredDepts = collegeId
    ? departments.filter((d) => String(d.college_id) === collegeId)
    : departments;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Event Discovery Engine</h1>
          <p className="text-slate-400 mt-1">
            Filter live events across Sapthagiri NPS University by category, college, department, date, or urgent deadlines.
          </p>
        </div>
        <p className="text-sm font-medium text-slate-300 glass-card px-4 py-2">
          Showing <span className="text-electric-400 font-bold">{total}</span> live events
        </p>
      </div>

      {/* Filter Panel */}
      <section aria-label="Event Filters" className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="discover-q" className="block text-sm font-medium text-slate-300">
              Search Keyword
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" aria-hidden="true" />
              <input
                id="discover-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Hackathon, AI, Rust..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-surface/90 border border-white/15 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-electric-400"
              />
            </div>
          </div>

          <Select label="Category" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All Categories</option>
            <option value="hackathon">Hackathon</option>
            <option value="workshop">Workshop</option>
            <option value="tech_talk">Tech Talk</option>
            <option value="symposium">Symposium</option>
            <option value="seminar">Seminar</option>
            <option value="cultural">Cultural</option>
          </Select>

          <Select
            label="College / School"
            value={collegeId}
            onChange={(e) => {
              setCollegeId(e.target.value);
              setDeptId("");
            }}
          >
            <option value="">All Campuses</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select label="Department" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
            <option value="">All Departments</option>
            {filteredDepts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <Input label="From Date" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input label="To Date" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <Select label="Sort By" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="date_asc">Upcoming Date</option>
            <option value="deadline_asc">Deadline Closing Soonest</option>
            <option value="popular">Most Popular</option>
            <option value="newest">Recently Added</option>
          </Select>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setClosingSoon((v) => !v)}
              aria-pressed={closingSoon}
              className={`flex-1 min-h-[44px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                closingSoon
                  ? "bg-rose-500/20 border-rose-500/50 text-rose-200"
                  : "bg-white/5 border-white/15 text-slate-300 hover:bg-white/10"
              }`}
            >
              <Flame className="w-4 h-4 text-rose-400" aria-hidden="true" />
              Closing Soon
            </button>
            <Button variant="ghost" onClick={handleReset} icon={<RotateCcw className="w-4 h-4" />}>
              Reset
            </Button>
          </div>
        </div>
      </section>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card h-96 animate-pulse bg-white/5" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="glass-card p-12 text-center space-y-4">
          <p className="text-xl font-semibold text-white">No events match your filters</p>
          <p className="text-slate-400">Try clearing a date range or switching departments.</p>
          <Button variant="secondary" onClick={handleReset}>
            Clear All Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((ev) => (
            <EventCard key={ev.id} event={ev} onRegister={handleRegister} registering={registeringId === ev.id} />
          ))}
        </div>
      )}
    </div>
  );
}
