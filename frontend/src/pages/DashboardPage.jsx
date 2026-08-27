import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import SummaryCard from "../components/SummaryCard";
import { patientApi } from "../services/api/patientApi";
import { reportApi } from "../services/api/reportApi";
import { prescriptionApi } from "../services/api/prescriptionApi";

const uniqueById = (items = []) => {
  const seen = new Set();
  return items.filter((item) => {
    const id = item?._id;
    if (!id || seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
};

export default function DashboardPage() {
  const { globalSearch = "" } = useOutletContext() || {};
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [patients, setPatients] = useState([]);
  const [reports, setReports] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setError("");
      try {
        const [patientsResponse, reportsResponse] = await Promise.all([patientApi.list(), reportApi.list()]);
        const loadedPatients = patientsResponse?.data || [];
        const loadedReports = reportsResponse?.data || [];

        const prescriptionPromises = loadedPatients.slice(0, 25).map((patient) =>
          prescriptionApi
            .byPatient(patient._id)
            .then((response) =>
              (response?.data || []).map((record) => ({
                ...record,
                patient: record.patient || patient
              }))
            )
            .catch(() => [])
        );

        const mergedPrescriptions = uniqueById((await Promise.all(prescriptionPromises)).flat()).sort(
          (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
        );

        setPatients(loadedPatients);
        setReports(loadedReports);
        setPrescriptions(mergedPrescriptions);
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Unable to load dashboard metrics.");
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const filteredPatients = useMemo(() => {
    const search = globalSearch.trim().toLowerCase();
    if (!search) {
      return patients;
    }
    return patients.filter((patient) =>
      [patient?.name, patient?.email].filter(Boolean).some((value) => String(value).toLowerCase().includes(search))
    );
  }, [globalSearch, patients]);

  const totalPatients = filteredPatients.length;
  const activeCases = useMemo(() => {
    const pastMonth = Date.now() - 1000 * 60 * 60 * 24 * 30;
    const activePatientIds = new Set(
      reports
        .filter((report) => new Date(report.createdAt).getTime() >= pastMonth)
        .map((report) => report?.patient?._id || report?.patient)
        .filter(Boolean)
    );
    return activePatientIds.size;
  }, [reports]);

  const recentReports = reports.slice(0, 6);
  const recentPrescriptions = prescriptions.slice(0, 6);

  const reportTypeDistribution = useMemo(() => {
    const counts = reports.reduce((accumulator, report) => {
      const key = report?.reportType || "General";
      return { ...accumulator, [key]: (accumulator[key] || 0) + 1 };
    }, {});
    const entries = Object.entries(counts).sort((left, right) => right[1] - left[1]);
    const maxValue = entries[0]?.[1] || 1;
    return entries.map(([type, count]) => ({
      type,
      count,
      width: `${Math.max(14, Math.round((count / maxValue) * 100))}%`
    }));
  }, [reports]);

  if (loading) {
    return <div className="medical-card p-6 text-slate-600">Loading hospital dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Total Patients" value={totalPatients} caption="Filtered by current search scope" accent="blue" />
        <SummaryCard title="Active Cases (30d)" value={activeCases} caption="Patients with reports in the last 30 days" accent="teal" />
        <SummaryCard title="Recent Reports" value={recentReports.length} caption="Latest uploaded or doctor-created reports" accent="blue" />
        <SummaryCard title="Recent Prescriptions" value={recentPrescriptions.length} caption="Most recent voice and manual prescriptions" accent="teal" />
      </section>

      <section className="medical-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Quick Actions</h2>
            <p className="text-sm text-slate-500">Jump directly to clinical workflows.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white" to="/app/patients">Manage Patients</Link>
            <Link className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white" to="/app/reports">Analyze Report</Link>
            <Link className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white" to="/app/voice-assistant">Open Voice Assistant</Link>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-5">
        <article className="medical-card p-5 xl:col-span-2">
          <h3 className="text-lg font-semibold text-slate-900">Report Type Distribution</h3>
          <p className="text-sm text-slate-500">Lightweight chart for report trend visibility.</p>
          <div className="mt-4 space-y-3">
            {reportTypeDistribution.length === 0 ? (
              <p className="text-sm text-slate-500">No reports available.</p>
            ) : (
              reportTypeDistribution.map((entry) => (
                <div key={entry.type} className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>{entry.type}</span>
                    <span>{entry.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-blue-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-teal-500" style={{ width: entry.width }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </article>

        <article className="medical-card p-5 xl:col-span-3">
          <h3 className="text-lg font-semibold text-slate-900">Recent Reports</h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2">Patient</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Diagnosis</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentReports.length === 0 ? (
                  <tr>
                    <td className="py-3 text-slate-500" colSpan={4}>No reports yet.</td>
                  </tr>
                ) : (
                  recentReports.map((report) => (
                    <tr key={report._id} className="border-t border-blue-50">
                      <td className="py-2 text-slate-700">{report?.patient?.name || "Unknown"}</td>
                      <td className="py-2 text-slate-700">{report?.reportType || "General"}</td>
                      <td className="py-2 text-slate-700">{report?.diagnosis || "Pending"}</td>
                      <td className="py-2 text-slate-500">{new Date(report.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <section className="medical-card p-5">
        <h3 className="text-lg font-semibold text-slate-900">Recent Prescriptions</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2">Patient</th>
                <th className="py-2">Problem</th>
                <th className="py-2">Prescription</th>
                <th className="py-2">Duration</th>
                <th className="py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {recentPrescriptions.length === 0 ? (
                <tr>
                  <td className="py-3 text-slate-500" colSpan={5}>No prescriptions recorded yet.</td>
                </tr>
              ) : (
                recentPrescriptions.map((record) => (
                  <tr key={record._id} className="border-t border-blue-50">
                    <td className="py-2 text-slate-700">{record?.patientName || record?.patient?.name || "Unknown"}</td>
                    <td className="py-2 text-slate-700">{record?.problem || record?.diagnosis || "N/A"}</td>
                    <td className="py-2 text-slate-700">{record?.prescription || "N/A"}</td>
                    <td className="py-2 text-slate-700">{record?.duration || "N/A"}</td>
                    <td className="py-2 text-slate-500">{new Date(record.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
