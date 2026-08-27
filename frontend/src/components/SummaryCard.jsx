export default function SummaryCard({ title, value, caption, accent = "blue" }) {
  const accentClass = accent === "teal" ? "from-teal-500 to-teal-400" : "from-blue-600 to-blue-500";

  return (
    <article className="medical-card overflow-hidden">
      <div className={`h-1.5 w-full bg-gradient-to-r ${accentClass}`} />
      <div className="p-5">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="mt-2 text-3xl font-semibold text-slate-900">{value}</p>
        {caption ? <p className="mt-2 text-xs text-slate-500">{caption}</p> : null}
      </div>
    </article>
  );
}
