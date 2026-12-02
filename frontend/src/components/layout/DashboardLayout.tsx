import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  Award,
  BarChart3,
  CalendarPlus,
  Gavel,
  LayoutGrid,
  Menu,
  Shield,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Badge } from "../ui/Badge";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const isOrganizerOrAdmin = ["organizer", "college_admin", "super_admin"].includes(user.role);
  const isJudge = ["teacher", "organizer", "college_admin", "super_admin"].includes(user.role);
  const isAdmin = ["college_admin", "super_admin"].includes(user.role);

  const navItems: NavItem[] = [
    { to: "/dashboard", label: "Analytics Overview", icon: <BarChart3 className="w-5 h-5" />, end: true },
    { to: "/dashboard/registrations", label: "My Registrations", icon: <Ticket className="w-5 h-5" /> },
    { to: "/dashboard/teams", label: "Teams & Invites", icon: <Users className="w-5 h-5" /> },
    { to: "/dashboard/certificates", label: "Certificates", icon: <Award className="w-5 h-5" /> },
  ];

  if (isOrganizerOrAdmin) {
    navItems.push({
      to: "/dashboard/organizer",
      label: "Organizer Studio",
      icon: <CalendarPlus className="w-5 h-5" />,
    });
  }
  if (isJudge) {
    navItems.push({
      to: "/dashboard/judging",
      label: "Hackathon Judging",
      icon: <Gavel className="w-5 h-5" />,
    });
  }
  if (isAdmin) {
    navItems.push({
      to: "/dashboard/admin",
      label: "Admin Console",
      icon: <Shield className="w-5 h-5" />,
    });
  }

  const sidebarContent = (
    <div className="flex flex-col h-full gap-6">
      <div className="glass-card p-4">
        <p className="font-semibold text-white truncate">{user.full_name}</p>
        <p className="text-sm text-slate-400 truncate">{user.email}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="violet">{user.role.replace("_", " ")}</Badge>
          {user.dept_code && <Badge tone="blue">{user.dept_code}</Badge>}
        </div>
        {user.roll_no && (
          <p className="text-xs text-slate-400 mt-2 font-mono">USN: {user.roll_no}</p>
        )}
      </div>

      <nav aria-label="Dashboard Sidebar" className="flex flex-col gap-1.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `min-h-[44px] px-4 py-2.5 rounded-xl flex items-center gap-3 text-base font-medium transition-all ${
                isActive
                  ? "bg-gradient-to-r from-electric-600/30 to-violet-600/20 text-white border border-electric-500/40 shadow-glow"
                  : "text-slate-300 hover:text-white hover:bg-white/5 border border-transparent"
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="lg:hidden mb-4 flex items-center justify-between glass-card p-3">
        <span className="font-semibold text-white flex items-center gap-2">
          <LayoutGrid className="w-5 h-5 text-electric-400" />
          Workspace Menu
        </span>
        <button
          type="button"
          onClick={() => setSidebarOpen((o) => !o)}
          aria-label="Toggle dashboard sidebar"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className={`${sidebarOpen ? "block" : "hidden"} lg:block lg:col-span-3 lg:sticky lg:top-24`}>
          {sidebarContent}
        </aside>
        <main className="lg:col-span-9 space-y-8 min-w-0">{children}</main>
      </div>
    </div>
  );
}
