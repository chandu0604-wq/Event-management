import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  Code2,
  Cpu,
  Flame,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { api } from "../lib/api";
import type { EventItem, EventListResponse, PublicStats } from "../types";
import { useAuth } from "../context/AuthContext";
import { EventCard } from "../components/events/EventCard";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";

export function LandingPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [closingSoon, setClosingSoon] = useState<EventItem[]>([]);
  const [featuredEvents, setFeaturedEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [registeringId, setRegisteringId] = useState<number | null>(null);

  const navigate = useNavigate();
  const { user, pushToast } = useAuth();

  const loadData = async () => {
    try {
      const [statsRes, closingRes, allRes] = await Promise.all([
        api.get<PublicStats>("/api/analytics/public"),
        api.get<EventListResponse>("/api/events?closing_soon=true&sort=deadline_asc&limit=3"),
        api.get<EventListResponse>("/api/events?sort=date_asc&limit=6"),
      ]);
      setStats(statsRes);
      setClosingSoon(closingRes.items);
      setFeaturedEvents(allRes.items);
    } catch {
      // handled gracefully via empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  const handleRegister = async (event: EventItem) => {
    if (!user) {
      navigate("/login");
      return;
    }
    setRegisteringId(event.id);
    try {
      await api.post(`/api/events/${event.id}/register`);
      pushToast({ title: "Registered!", message: `You are confirmed for ${event.name}.`, tone: "success" });
      await loadData();
    } catch (err) {
      pushToast({
        title: "Registration failed",
        message: err instanceof Error ? err.message : "Could not register",
        tone: "error",
      });
    } finally {
      setRegisteringId(null);
    }
  };

  return (
    <div className="relative overflow-hidden">
      {/* Animated Hero Section */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28 border-b border-white/10">
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <motion.div
            animate={{ x: [0, 30, -20, 0], y: [0, -25, 20, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full bg-electric-600/20 blur-[120px]"
          />
          <motion.div
            animate={{ x: [0, -35, 25, 0], y: [0, 30, -20, 0] }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-10 -right-24 w-[480px] h-[480px] rounded-full bg-violet-600/20 blur-[120px]"
          />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
              backgroundSize: "56px 56px",
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Badge tone="blue" className="mb-6">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Sapthagiri NPS University • Official Event Hub
            </Badge>

            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.08]">
              Discover. Participate.{" "}
              <span className="gradient-text">Innovate.</span>
            </h1>

            <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto">
              The unified event, hackathon, team formation, and QR-verified credential platform for CS, AI/ML, ISE, and all Sapthagiri NPS University builders.
            </p>

            {/* Global Search Bar */}
            <form
              onSubmit={handleSearch}
              role="search"
              aria-label="Global Event Search"
              className="mt-10 max-w-2xl mx-auto glass-panel p-2 rounded-2xl flex flex-col sm:flex-row gap-2"
            >
              <label htmlFor="hero-search" className="sr-only">
                Search events, hackathons, or departments
              </label>
              <div className="flex-1 flex items-center gap-3 px-4">
                <Search className="w-5 h-5 text-electric-400 shrink-0" aria-hidden="true" />
                <input
                  id="hero-search"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search hackathons, AI workshops, CS symposiums..."
                  className="w-full min-h-[44px] bg-transparent text-base text-white placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <Button type="submit" variant="primary" className="sm:px-7">
                Explore Events
              </Button>
            </form>

            {/* Quick Action Links */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link to="/discover?closing_soon=true">
                <Button variant="secondary" icon={<Flame className="w-4 h-4 text-rose-400" />}>
                  Closing Soon ({stats?.closing_soon_count ?? "…"})
                </Button>
              </Link>
              <Link to="/hackathons">
                <Button variant="violet" icon={<Trophy className="w-4 h-4" />}>
                  Hackathon Portal &amp; Leaderboard
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Live Platform Metrics from API */}
          <div className="mt-16 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Active Campus Events", value: stats?.total_events ?? "—", icon: Calendar },
              { label: "Live Hackathons", value: stats?.total_hackathons ?? "—", icon: Trophy },
              { label: "Verified Registrations", value: stats?.total_registrations ?? "—", icon: Code2 },
              { label: "University Departments", value: stats?.total_departments ?? "—", icon: Cpu },
            ].map((item) => (
              <div key={item.label} className="glass-card p-5 text-left flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-electric-500/15 border border-electric-500/25 flex items-center justify-center shrink-0">
                  <item.icon className="w-6 h-6 text-electric-400" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold text-white">{item.value}</p>
                  <p className="text-sm text-slate-400">{item.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Registration Closing Soon Spotlight */}
      {closingSoon.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <Badge tone="rose" className="mb-2">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                Closing Within 72 Hours
              </Badge>
              <h2 className="text-3xl font-bold text-white">Registration Closing Soon</h2>
            </div>
            <Link
              to="/discover?closing_soon=true"
              className="min-h-[44px] inline-flex items-center gap-2 text-electric-400 hover:text-electric-300 font-semibold"
            >
              View all urgent deadlines <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {closingSoon.map((ev) => (
              <EventCard key={ev.id} event={ev} onRegister={handleRegister} registering={registeringId === ev.id} />
            ))}
          </div>
        </section>
      )}

      {/* Featured Upcoming Events */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <Badge tone="violet" className="mb-2">Curated For SNPSU</Badge>
            <h2 className="text-3xl font-bold text-white">Upcoming Campus Highlights</h2>
          </div>
          <Link
            to="/discover"
            className="min-h-[44px] inline-flex items-center gap-2 text-electric-400 hover:text-electric-300 font-semibold"
          >
            Browse full calendar <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="glass-card h-96 animate-pulse bg-white/5" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} onRegister={handleRegister} registering={registeringId === ev.id} />
            ))}
          </div>
        )}
      </section>

      {/* University Pillars / Verification CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="glass-panel rounded-3xl p-8 sm:p-12 border border-electric-500/25 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <Badge tone="emerald">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              QR-Verified Academic Credentials
            </Badge>
            <h2 className="text-3xl font-bold text-white">Instant PDF Certificates with QR Verification</h2>
            <p className="text-slate-300">
              Every hackathon win, workshop completion, and symposium presentation on CAMPUSX generates a cryptographically unique credential ID verifiable by recruiters and faculty.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/verify">
              <Button variant="primary" icon={<ShieldCheck className="w-4 h-4" />}>
                Verify a Certificate
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="secondary">Create Student Account</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
