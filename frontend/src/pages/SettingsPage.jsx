import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";

const resolveHealthUrl = () => {
  const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
  return apiBase.replace(/\/api\/?$/, "/health");
};

export default function SettingsPage() {
  const { user } = useAuth();
  const [healthState, setHealthState] = useState({ status: "checking", details: null });

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch(resolveHealthUrl());
        if (!response.ok) {
          throw new Error(`Health endpoint returned ${response.status}`);
        }
        const payload = await response.json();
        setHealthState({ status: "ok", details: payload });
      } catch (error) {
        setHealthState({
          status: "error",
          details: { message: error.message || "Failed to reach backend health endpoint." }
        });
      }
    };

    checkHealth();
  }, []);

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <section className="medical-card p-5 xl:col-span-1">
        <h2 className="text-xl font-semibold text-slate-900">Doctor Profile</h2>
        <div className="mt-4 space-y-2 text-sm text-slate-700">
          <p><strong>Name:</strong> {user?.name || "N/A"}</p>
          <p><strong>Email:</strong> {user?.email || "N/A"}</p>
          <p><strong>Role:</strong> {user?.role || "N/A"}</p>
        </div>
      </section>

      <section className="medical-card p-5 xl:col-span-1">
        <h2 className="text-xl font-semibold text-slate-900">System Connectivity</h2>
        <p className="mt-2 text-sm text-slate-500">Backend health and API base configuration.</p>
        <div className="mt-4 space-y-3 text-sm">
          <p><strong>API Base:</strong> {import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"}</p>
          <p><strong>Health URL:</strong> {resolveHealthUrl()}</p>
          <p>
            <strong>Status:</strong>{" "}
            {healthState.status === "checking" ? "Checking..." : healthState.status === "ok" ? "Connected" : "Unavailable"}
          </p>
          {healthState.details ? (
            <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">
              {JSON.stringify(healthState.details, null, 2)}
            </pre>
          ) : null}
        </div>
      </section>

      <section className="medical-card p-5 xl:col-span-1">
        <h2 className="text-xl font-semibold text-slate-900">Workspace Preferences</h2>
        <div className="mt-4 space-y-3 text-sm text-slate-700">
          <label className="flex items-center justify-between rounded-xl border border-blue-100 p-3">
            <span>Email notifications</span>
            <input type="checkbox" defaultChecked readOnly />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-blue-100 p-3">
            <span>Voice auto-parse confirmation</span>
            <input type="checkbox" defaultChecked readOnly />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-blue-100 p-3">
            <span>Compact table density</span>
            <input type="checkbox" readOnly />
          </label>
        </div>
      </section>
    </div>
  );
}
