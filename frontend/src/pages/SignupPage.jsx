import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const extractSignupError = (error) => {
  const responseData = error?.response?.data;
  if (Array.isArray(responseData?.errors) && responseData.errors.length > 0) {
    return responseData.errors.map((item) => item.msg).filter(Boolean).join(", ");
  }
  if (responseData?.message) {
    return responseData.message;
  }
  if (error?.message) {
    return error.message.includes("Network Error")
      ? "Cannot reach server. Ensure backend is running on port 5000."
      : error.message;
  }
  return "Signup failed. Please try again.";
};

export default function SignupPage() {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "patient" });
  const [error, setError] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await signup(form);
      navigate("/");
    } catch (err) {
      setError(extractSignupError(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--medical-bg)] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-8 shadow-[0_18px_40px_rgba(37,99,235,0.14)]">
        <div className="mb-6">
          <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
            New Hospital Account
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">Create Account</h1>
          <p className="mt-1 text-sm text-slate-600">Register patient or staff access to the care platform.</p>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <input
            type="text"
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            className="medical-input"
            required
          />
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
            minLength={8}
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            className="medical-input"
            required
          />
          <select
            value={form.role}
            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            className="medical-input"
          >
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
          {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
          <button className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
            Create Account
          </button>
        </form>

        <p className="mt-4 text-sm text-slate-600">
          Already registered? <Link to="/login" className="font-medium text-blue-700">Login</Link>
        </p>
      </div>
    </div>
  );
}
