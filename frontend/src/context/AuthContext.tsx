import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, getStoredToken, setStoredToken } from "../lib/api";
import type { AuthResponse, NotificationItem, User } from "../types";

interface ToastMessage {
  id: string;
  title: string;
  message: string;
  tone?: "info" | "success" | "error";
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastMessage[];
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    college_id?: number;
    dept_id?: number;
    roll_no?: string;
    year?: number;
  }) => Promise<User>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 5000);
    },
    [dismissToast]
  );

  const refreshNotifications = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const res = await api.get<{ items: NotificationItem[]; unread_count: number }>("/api/notifications");
      setNotifications(res.items);
      setUnreadCount(res.unread_count);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<User>("/api/auth/me")
      .then((me) => {
        setUser(me);
        refreshNotifications();
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [refreshNotifications]);

  // Real-time WebSocket listener for in-app alerts
  useEffect(() => {
    if (!user) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }
    const token = getStoredToken();
    if (!token) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/notifications?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        if (parsed?.event === "notification" && parsed?.data) {
          const item = parsed.data as NotificationItem;
          setNotifications((prev) => [item, ...prev]);
          setUnreadCount((c) => c + 1);
          pushToast({ title: item.title, message: item.message, tone: "info" });
        }
      } catch {
        // ignore malformed frames
      }
    };

    const ping = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send("ping");
      }
    }, 25000);

    return () => {
      clearInterval(ping);
      ws.close();
    };
  }, [user, pushToast]);

  const login = async (email: string, password: string): Promise<User> => {
    const data = await api.post<AuthResponse>("/api/auth/login", { email, password });
    setStoredToken(data.access_token);
    setUser(data.user);
    await refreshNotifications();
    pushToast({ title: "Welcome back", message: `Signed in as ${data.user.full_name}`, tone: "success" });
    return data.user;
  };

  const register = async (payload: {
    email: string;
    full_name: string;
    password: string;
    college_id?: number;
    dept_id?: number;
    roll_no?: string;
    year?: number;
  }): Promise<User> => {
    const data = await api.post<AuthResponse>("/api/auth/register", payload);
    setStoredToken(data.access_token);
    setUser(data.user);
    await refreshNotifications();
    pushToast({ title: "Account created", message: "Welcome to CAMPUSX at Sapthagiri NPS University", tone: "success" });
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    wsRef.current?.close();
  };

  const markNotificationRead = async (id: number) => {
    await api.patch(`/api/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const markAllNotificationsRead = async () => {
    await api.patch("/api/notifications/read-all");
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        unreadCount,
        toasts,
        login,
        register,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
