export default function PatientCard({ patient, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(patient)}
      className="medical-card w-full border border-transparent p-4 text-left transition hover:border-blue-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-base font-semibold text-slate-900">{patient?.name || "Unknown Patient"}</p>
          <p className="text-sm text-slate-500">{patient?.email || "No email"}</p>
        </div>
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
          Patient
        </span>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Registered: {patient?.createdAt ? new Date(patient.createdAt).toLocaleDateString() : "N/A"}
      </p>
    </button>
  );
}
