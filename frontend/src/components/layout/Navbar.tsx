import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";

export function Navbar() {
  const { user, unreadCount, notifications, markNotificationRead, markAllNotificationsRead, logout } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `min-h-[44px] px-3.5 py-2 rounded-xl text-base font-medium inline-flex items-center transition-colors ${
      isActive ? "bg-electric-500/15 text-electric-400" : "text-slate-300 hover:text-white hover:bg-white/5"
    }`;

  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-18 py-3 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center min-h-[44px] group shrink-0" aria-label="Sapthagiri NPS University CAMPUSX Home">
            <img
              src="/snpsu-logo.png"
              alt="Sapthagiri NPS University"
              className="h-11 sm:h-12 w-auto object-contain rounded-xl border border-white/10 shadow-sm"
            />
          </Link>

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
            <NavLink to="/discover" className={navLinkClass}>
              Discover Events
            </NavLink>
            <NavLink to="/hackathons" className={navLinkClass}>
              Hackathons
            </NavLink>
            <NavLink to="/gallery" className={navLinkClass}>
              Gallery
            </NavLink>
            <NavLink to="/verify" className={navLinkClass}>
              <ShieldCheck className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Verify ID
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label={`Notifications (${unreadCount} unread)`}
                    className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-electric-500 text-white text-xs font-bold flex items-center justify-center">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-panel rounded-2xl p-4 z-50 border border-white/15">
                      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                        <h3 className="font-semibold text-base text-white">Real-Time Alerts</h3>
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="min-h-[36px] px-2.5 text-xs font-medium text-electric-400 hover:text-electric-300 inline-flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto space-y-2">
                        {notifications.length === 0 ? (
                          <p className="text-sm text-slate-400 py-6 text-center">No notifications yet.</p>
                        ) : (
                          notifications.slice(0, 10).map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (!n.is_read) markNotificationRead(n.id);
                                setNotifOpen(false);
                                if (n.link) navigate(n.link);
                              }}
                              className={`w-full text-left p-3 rounded-xl border transition-colors min-h-[44px] ${
                                n.is_read
                                  ? "bg-white/[0.02] border-white/5 text-slate-400"
                                  : "bg-electric-500/10 border-electric-500/30 text-slate-100"
                              }`}
                            >
                              <p className="text-sm font-semibold">{n.title}</p>
                              <p className="text-xs text-slate-300 mt-1 line-clamp-2">{n.message}</p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link to="/dashboard" className="hidden sm:inline-flex">
                  <Button variant="secondary" icon={<LayoutDashboard className="w-4 h-4" />}>
                    Dashboard
                  </Button>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate("/");
                  }}
                  aria-label="Sign out"
                  className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-300"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary">Join SNPSU</Button>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-slate-200"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav aria-label="Mobile Navigation" className="lg:hidden pb-4 pt-2 border-t border-white/10 flex flex-col gap-1">
            <NavLink to="/discover" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Discover Events
            </NavLink>
            <NavLink to="/hackathons" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Hackathons
            </NavLink>
            <NavLink to="/gallery" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Gallery
            </NavLink>
            <NavLink to="/verify" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Verify ID
            </NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  Dashboard ({user.role.replace("_", " ")})
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                    navigate("/");
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-left text-rose-400 hover:bg-rose-500/10 font-medium"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1">
                  <Button variant="secondary" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1">
                  <Button variant="primary" className="w-full">
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
