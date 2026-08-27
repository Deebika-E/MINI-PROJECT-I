export default function ReportSummary({ report }) {
  return (
    <article className="medical-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">{report?.reportType || "General Report"}</p>
        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-teal-700">
          {report?.createdByPatient ? "Patient Upload" : "Doctor Entry"}
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-500">{report?.createdAt ? new Date(report.createdAt).toLocaleString() : "No date"}</p>
      <div className="mt-3 grid gap-2 text-sm text-slate-700">
        <p><strong>Diagnosis:</strong> {report?.diagnosis || "Not available"}</p>
        <p><strong>Treatment:</strong> {report?.treatmentNotes || "Not available"}</p>
        <p><strong>Prescription:</strong> {report?.prescription || "Not available"}</p>
      </div>
    </article>
  );
}
