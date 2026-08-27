import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--medical-bg)] p-4">
      <h1 className="text-4xl font-bold text-slate-900">404</h1>
      <p className="text-slate-600">The requested clinical page does not exist.</p>
      <Link to="/" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white">Go Home</Link>
    </div>
  );
}
