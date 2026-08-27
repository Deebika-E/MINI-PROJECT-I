import { useEffect, useState } from "react";
import { patientApi } from "../services/api/patientApi";
import { reportApi } from "../services/api/reportApi";
import { aiApi } from "../services/api/aiApi";
import { prescriptionApi } from "../services/api/prescriptionApi";

export default function PatientDashboardPage() {
  const [profileData, setProfileData] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [aiResult, setAiResult] = useState(null);
  const [reportFile, setReportFile] = useState(null);
  const [aiText, setAiText] = useState("");

  const load = async () => {
    const [profileRes, prescriptionsRes] = await Promise.all([patientApi.myProfile(), prescriptionApi.myList()]);
    setProfileData(profileRes.data);
    setPrescriptions(prescriptionsRes.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const uploadPatientReport = async (e) => {
    e.preventDefault();
    if (!reportFile) return;
    const formData = new FormData();
    formData.append("file", reportFile);
    await reportApi.createByPatient(formData);
    setReportFile(null);
    await load();
  };

  const analyze = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("text", aiText);
    const res = await aiApi.analyze(formData);
    setAiResult(res.data);
  };

  const diagnosisHistory = [...new Set(
    prescriptions
      .map((item) => item.diagnosis || item.problem)
      .filter(Boolean)
  )];

  const medicineList = [...new Set(
    prescriptions
      .flatMap((item) => (Array.isArray(item.medicines) ? item.medicines : []))
      .filter(Boolean)
  )];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl bg-white p-5 shadow-card lg:col-span-2">
        <h2 className="text-lg font-semibold">Treatment History</h2>
        <div className="mt-4 space-y-3">
          {(profileData?.reports || []).map((r) => (
            <article key={r._id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-col justify-between gap-2 md:flex-row">
                <div>
                  <p className="font-semibold text-slate-800">{r.reportType}</p>
                  <p className="text-sm text-slate-500">{new Date(r.createdAt).toLocaleString()}</p>
                </div>
                <p className="text-sm text-slate-600">Doctor: {r.doctor?.name || "Not assigned"}</p>
              </div>
              <p className="mt-2 text-sm text-slate-700"><strong>Diagnosis:</strong> {r.diagnosis || "Not available"}</p>
              <p className="mt-1 text-sm text-slate-700"><strong>Prescription:</strong> {r.prescription || "Not available"}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-semibold">Latest Prescriptions</h2>
        <div className="mt-4 space-y-3">
          {prescriptions.length === 0 ? (
            <p className="text-sm text-slate-500">No prescriptions available yet.</p>
          ) : (
            prescriptions.slice(0, 5).map((record) => (
              <article key={record._id} className="rounded-xl border border-slate-200 p-3 text-sm">
                <p className="font-semibold text-slate-800">{record.prescription || "Prescription pending"}</p>
                <p className="mt-1 text-slate-600">Diagnosis: {record.diagnosis || record.problem || "N/A"}</p>
                <p className="text-slate-600">Duration: {record.duration || "N/A"}</p>
                <p className="text-slate-500">{new Date(record.createdAt).toLocaleString()}</p>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-semibold">Upload Scan/Report</h2>
        <form onSubmit={uploadPatientReport} className="mt-4 space-y-3">
          <input
            type="file"
            accept=".pdf,.txt,image/*"
            onChange={(e) => setReportFile(e.target.files?.[0] || null)}
            className="w-full text-sm"
            required
          />
          <button className="w-full rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">Upload</button>
        </form>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-semibold">Diagnosis History</h2>
        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {diagnosisHistory.length === 0 ? (
            <li className="text-slate-500">No diagnosis history available.</li>
          ) : (
            diagnosisHistory.map((item) => (
              <li key={item} className="rounded-lg bg-slate-50 px-3 py-2">{item}</li>
            ))
          )}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-semibold">Medicine List</h2>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {medicineList.length === 0 ? (
            <li className="text-slate-500">No medicine list available.</li>
          ) : (
            medicineList.map((medicine) => (
              <li key={medicine} className="rounded-full bg-brand-100 px-3 py-1 text-brand-700">
                {medicine}
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-card lg:col-span-3">
        <h2 className="text-lg font-semibold">AI Summary Assistant</h2>
        <form onSubmit={analyze} className="mt-4 space-y-3">
          <textarea
            rows={5}
            placeholder="Paste medical report text for AI interpretation"
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
          />
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">Analyze</button>
        </form>

        {aiResult ? (
          <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm">
            <p><strong>Clinical Summary:</strong> {aiResult.clinical_summary}</p>
            <p><strong>Patient-Friendly:</strong> {aiResult.patient_friendly_summary}</p>
            <p><strong>Risk Flags:</strong> {(aiResult.risk_flags || []).join(", ") || "None"}</p>
            <p><strong>Recommended Follow-up:</strong> {aiResult.recommended_followup}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
