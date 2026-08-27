import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const extractLoginError = (error) => {
  const responseData = error?.response?.data;
  if (responseData?.message) {
    return responseData.message;
  }
  if (error?.message?.includes("Network Error")) {
    return "Cannot reach server. Ensure backend is running on port 5000.";
  }
  return "Login failed. Check your credentials.";
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await login(form);
      navigate("/");
    } catch (err) {
      setError(extractLoginError(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--medical-bg)] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-8 shadow-[0_18px_40px_rgba(37,99,235,0.14)]">
        <div className="mb-6">
          <span className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-700">
            Hospital Access
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">Secure Login</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in to access the clinical operations dashboard.</p>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className="medical-input"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            className="medical-input"
            required
          />
          {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
          <button className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
            Login
          </button>
        </form>

        <p className="mt-4 text-sm text-slate-600">
          New user? <Link to="/signup" className="font-medium text-blue-700">Create account</Link>
        </p>
      </div>
    </div>
  );
}
