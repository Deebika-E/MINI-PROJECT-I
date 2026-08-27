import { useEffect, useMemo, useState } from "react";
import { patientApi } from "../services/api/patientApi";
import { reportService } from "../services/reportService";

const initialReportForm = {
  patientId: "",
  reportType: "Consultation",
  diagnosis: "",
  treatmentNotes: "",
  prescription: ""
};

export default function ReportsPage() {
  const [patients, setPatients] = useState([]);
  const [reports, setReports] = useState([]);
  const [form, setForm] = useState(initialReportForm);
  const [file, setFile] = useState(null);
  const [aiSummary, setAiSummary] = useState(null);
  const [savingReport, setSavingReport] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    const [patientsResponse, reportsResponse] = await Promise.all([patientApi.list(), reportService.list()]);
    const patientList = patientsResponse?.data || [];
    setPatients(patientList);
    setReports(reportsResponse?.data || []);
    if (!form.patientId && patientList[0]?._id) {
      setForm((previous) => ({ ...previous, patientId: patientList[0]._id }));
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      setError("");
      try {
        await loadData();
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Unable to load reports workspace.");
      }
    };
    bootstrap();
  }, []);

  const selectedPatient = useMemo(
    () => patients.find((patient) => patient._id === form.patientId),
    [form.patientId, patients]
  );

  const saveReport = async (event) => {
    event.preventDefault();
    if (!form.patientId) {
      setError("Please select a patient.");
      return;
    }

    setSavingReport(true);
    setError("");
    setSuccess("");
    try {
      const formData = new FormData();
      formData.append("patientId", form.patientId);
      formData.append("reportType", form.reportType);
      formData.append("diagnosis", form.diagnosis);
      formData.append("treatmentNotes", form.treatmentNotes);
      formData.append("prescription", form.prescription);
      if (file) {
        formData.append("file", file);
      }

      await reportService.uploadDoctorReport(formData);
      setSuccess("Medical report saved successfully.");
      setForm((previous) => ({
        ...previous,
        diagnosis: "",
        treatmentNotes: "",
        prescription: "",
        reportType: "Consultation"
      }));
      setFile(null);
      await loadData();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "Unable to save report.");
    } finally {
      setSavingReport(false);
    }
  };

  const analyzeReport = async () => {
    setAnalyzing(true);
    setError("");
    try {
      const textForAnalysis = [
        selectedPatient ? `Patient: ${selectedPatient.name}` : "",
        `Report Type: ${form.reportType}`,
        `Symptoms/Diagnosis: ${form.diagnosis}`,
        `Clinical Notes: ${form.treatmentNotes}`,
        `Prescription: ${form.prescription}`
      ]
        .filter(Boolean)
        .join("\n");

      const formData = new FormData();
      formData.append("text", textForAnalysis);
      if (file) {
        formData.append("file", file);
      }

      const response = await reportService.analyze(formData);
      setAiSummary(response?.data || null);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "AI analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  };

  const extractedFields = aiSummary?.extracted_report_fields || {};

  return (
    <div className="space-y-6">
      <section className="grid gap-6 xl:grid-cols-5">
        <article className="medical-card p-5 xl:col-span-2">
          <h2 className="text-xl font-semibold text-slate-900">Upload & Analyze Report</h2>
          <p className="text-sm text-slate-500">Generate a structured AI review and store the report in the patient timeline.</p>

          <form onSubmit={saveReport} className="mt-4 space-y-3">
            <select
              value={form.patientId}
              onChange={(event) => setForm((previous) => ({ ...previous, patientId: event.target.value }))}
              className="medical-input"
              required
            >
              <option value="">Select Patient</option>
              {patients.map((patient) => (
                <option key={patient._id} value={patient._id}>{patient.name} ({patient.email})</option>
              ))}
            </select>

            <input
              value={form.reportType}
              onChange={(event) => setForm((previous) => ({ ...previous, reportType: event.target.value }))}
              className="medical-input"
              placeholder="Report Type"
            />
            <textarea
              rows={3}
              value={form.diagnosis}
              onChange={(event) => setForm((previous) => ({ ...previous, diagnosis: event.target.value }))}
              className="medical-input"
              placeholder="Symptoms / Diagnosis"
            />
            <textarea
              rows={3}
              value={form.treatmentNotes}
              onChange={(event) => setForm((previous) => ({ ...previous, treatmentNotes: event.target.value }))}
              className="medical-input"
              placeholder="Clinical Notes"
            />
            <textarea
              rows={2}
              value={form.prescription}
              onChange={(event) => setForm((previous) => ({ ...previous, prescription: event.target.value }))}
              className="medical-input"
              placeholder="Prescription"
            />
            <input
              type="file"
              accept=".pdf,.txt,image/*"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              className="medical-input"
            />

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={analyzeReport}
                disabled={analyzing}
                className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {analyzing ? "Analyzing..." : "Analyze with AI"}
              </button>
              <button
                type="submit"
                disabled={savingReport}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingReport ? "Saving..." : "Save Report"}
              </button>
            </div>
          </form>
        </article>

        <article className="medical-card p-5 xl:col-span-3">
          <h2 className="text-xl font-semibold text-slate-900">AI Structured Summary</h2>
          <p className="text-sm text-slate-500">Symptoms, diagnosis, prescription, and clinical notes in a readable structure.</p>

          {!aiSummary ? (
            <p className="mt-4 text-sm text-slate-500">Run AI analysis to view structured extraction.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <section className="rounded-xl border border-blue-100 bg-blue-50/40 p-4">
                <h3 className="text-sm font-semibold text-blue-900">Symptoms</h3>
                <p className="mt-2 text-sm text-slate-700">{extractedFields.key_findings?.join(", ") || extractedFields.diagnosis || "N/A"}</p>
              </section>
              <section className="rounded-xl border border-blue-100 bg-blue-50/40 p-4">
                <h3 className="text-sm font-semibold text-blue-900">Diagnosis</h3>
                <p className="mt-2 text-sm text-slate-700">{extractedFields.diagnosis || aiSummary.clinical_summary || "N/A"}</p>
              </section>
              <section className="rounded-xl border border-teal-100 bg-teal-50/40 p-4">
                <h3 className="text-sm font-semibold text-teal-900">Prescription</h3>
                <p className="mt-2 text-sm text-slate-700">{extractedFields.prescription || "N/A"}</p>
              </section>
              <section className="rounded-xl border border-teal-100 bg-teal-50/40 p-4">
                <h3 className="text-sm font-semibold text-teal-900">Notes</h3>
                <p className="mt-2 text-sm text-slate-700">{extractedFields.treatment_notes || aiSummary.recommended_followup || "N/A"}</p>
              </section>
              <section className="rounded-xl border border-slate-200 bg-white p-4 md:col-span-2">
                <h3 className="text-sm font-semibold text-slate-900">Extracted Text Preview</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{aiSummary.extracted_text_preview || "No extracted text preview."}</p>
              </section>
            </div>
          )}
        </article>
      </section>

      <section className="medical-card p-5">
        <h2 className="text-xl font-semibold text-slate-900">Recent Reports</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2">Patient</th>
                <th className="py-2">Report Type</th>
                <th className="py-2">Diagnosis</th>
                <th className="py-2">Prescription</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 ? (
                <tr>
                  <td className="py-3 text-slate-500" colSpan={5}>No reports available.</td>
                </tr>
              ) : (
                reports.slice(0, 10).map((report) => (
                  <tr key={report._id} className="border-t border-blue-50">
                    <td className="py-2 text-slate-700">{report?.patient?.name || "Unknown"}</td>
                    <td className="py-2 text-slate-700">{report?.reportType || "General"}</td>
                    <td className="py-2 text-slate-700">{report?.diagnosis || "N/A"}</td>
                    <td className="py-2 text-slate-700">{report?.prescription || "N/A"}</td>
                    <td className="py-2 text-slate-500">{new Date(report.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {success ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p> : null}
      {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
