import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCircle2, AlertCircle, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export function ToastStack() {
  const { toasts, dismissToast } = useAuth();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-3 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? AlertCircle : Bell;
          const border =
            t.tone === "success"
              ? "border-emerald-500/40"
              : t.tone === "error"
              ? "border-rose-500/40"
              : "border-electric-500/40";
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={`pointer-events-auto glass-panel rounded-2xl p-4 border ${border} flex items-start gap-3`}
            >
              <Icon className="w-5 h-5 text-electric-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-white">{t.title}</p>
                <p className="text-sm text-slate-300 mt-0.5 line-clamp-2">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="min-h-[44px] min-w-[44px] -my-2 -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
