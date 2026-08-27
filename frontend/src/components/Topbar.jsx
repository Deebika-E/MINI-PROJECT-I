import { useMemo } from "react";
import { useAuth } from "../hooks/useAuth";

export default function Topbar({ searchTerm = "", onSearchChange }) {
  const { user, logout } = useAuth();

  const initials = useMemo(() => {
    const words = String(user?.name || "Doctor").split(" ").filter(Boolean);
    return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "DR";
  }, [user?.name]);

  return (
    <header className="medical-panel flex flex-col gap-4 border-b border-blue-100 px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div className="relative w-full md:max-w-xl">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">Search</span>
        <input
          value={searchTerm}
          onChange={(event) => onSearchChange?.(event.target.value)}
          placeholder="Find patients, reports, or prescriptions"
          className="h-11 w-full rounded-xl border border-blue-100 bg-white pl-16 pr-4 text-sm text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          className="relative h-10 w-10 rounded-xl border border-blue-100 bg-white text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
          aria-label="Notifications"
        >
          <span className="text-base">🔔</span>
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-teal-500" />
        </button>

        <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-white px-3 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-xs font-semibold text-white">
            {initials}
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-slate-900">{user?.name || "Doctor"}</p>
            <p className="text-xs uppercase tracking-wide text-slate-500">{user?.role || "staff"}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
