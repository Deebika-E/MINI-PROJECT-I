import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import PatientCard from "../components/PatientCard";
import ReportSummary from "../components/ReportSummary";
import { patientApi } from "../services/api/patientApi";
import { prescriptionApi } from "../services/api/prescriptionApi";

export default function PatientsPage() {
  const { globalSearch = "" } = useOutletContext() || {};
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedPatientData, setSelectedPatientData] = useState(null);
  const [patientPrescriptions, setPatientPrescriptions] = useState([]);
  const [newPatient, setNewPatient] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(true);
  const [savingPatient, setSavingPatient] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPatients = async () => {
    const response = await patientApi.list();
    const list = response?.data || [];
    setPatients(list);
    if (!selectedPatientId && list[0]?._id) {
      setSelectedPatientId(list[0]._id);
    }
    return list;
  };

  useEffect(() => {
    const bootstrap = async () => {
      setLoading(true);
      setError("");
      try {
        await loadPatients();
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Failed to load patient list.");
      } finally {
        setLoading(false);
      }
    };
    bootstrap();
  }, []);

  useEffect(() => {
    const loadDetail = async () => {
      if (!selectedPatientId) {
        setSelectedPatientData(null);
        setPatientPrescriptions([]);
        return;
      }
      setError("");
      try {
        const [detailResponse, prescriptionResponse] = await Promise.all([
          patientApi.detail(selectedPatientId),
          prescriptionApi.byPatient(selectedPatientId)
        ]);
        setSelectedPatientData(detailResponse?.data || null);
        setPatientPrescriptions(prescriptionResponse?.data || []);
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Failed to load selected patient details.");
      }
    };
    loadDetail();
  }, [selectedPatientId]);

  const filteredPatients = useMemo(() => {
    const search = globalSearch.trim().toLowerCase();
    if (!search) {
      return patients;
    }
    return patients.filter((patient) =>
      [patient?.name, patient?.email].filter(Boolean).some((value) => String(value).toLowerCase().includes(search))
    );
  }, [globalSearch, patients]);

  const createPatient = async (event) => {
    event.preventDefault();
    setSavingPatient(true);
    setError("");
    setSuccess("");
    try {
      await patientApi.create(newPatient);
      setNewPatient({ name: "", email: "", password: "" });
      const updatedList = await loadPatients();
      if (updatedList[0]?._id) {
        setSelectedPatientId(updatedList[0]._id);
      }
      setSuccess("Patient profile created successfully.");
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "Unable to create patient profile.");
    } finally {
      setSavingPatient(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-6">
      <section className="medical-card p-5 xl:col-span-2">
        <h2 className="text-xl font-semibold text-slate-900">Patient Directory</h2>
        <p className="text-sm text-slate-500">Search and select patients to review complete records.</p>

        <div className="mt-4 space-y-3 max-h-[520px] overflow-y-auto pr-1">
          {loading ? (
            <p className="text-sm text-slate-500">Loading patients...</p>
          ) : filteredPatients.length === 0 ? (
            <p className="text-sm text-slate-500">No patients found.</p>
          ) : (
            filteredPatients.map((patient) => (
              <div
                key={patient._id}
                className={`rounded-2xl border ${
                  selectedPatientId === patient._id ? "border-blue-300 bg-blue-50/60" : "border-transparent"
                } p-1`}
              >
                <PatientCard patient={patient} onSelect={() => setSelectedPatientId(patient._id)} />
              </div>
            ))
          )}
        </div>
      </section>

      <section className="medical-card p-5 xl:col-span-4">
        <h2 className="text-xl font-semibold text-slate-900">Patient Details</h2>
        {!selectedPatientData ? (
          <p className="mt-4 text-sm text-slate-500">Select a patient to view detailed information.</p>
        ) : (
          <div className="mt-4 space-y-5">
            <div className="grid gap-4 md:grid-cols-3">
              <article className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Patient</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{selectedPatientData?.user?.name}</p>
                <p className="text-sm text-slate-600">{selectedPatientData?.user?.email}</p>
              </article>
              <article className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Demographics</p>
                <p className="mt-1 text-sm text-slate-700">Age: {selectedPatientData?.profile?.demographics?.age || "N/A"}</p>
                <p className="text-sm text-slate-700">Blood Type: {selectedPatientData?.profile?.demographics?.bloodType || "N/A"}</p>
                <p className="text-sm text-slate-700">Gender: {selectedPatientData?.profile?.demographics?.gender || "N/A"}</p>
              </article>
              <article className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Clinical Snapshot</p>
                <p className="mt-1 text-sm text-slate-700">Reports: {(selectedPatientData?.reports || []).length}</p>
                <p className="text-sm text-slate-700">Prescriptions: {patientPrescriptions.length}</p>
                <p className="text-sm text-slate-700">Allergies: {(selectedPatientData?.profile?.history?.allergies || []).length}</p>
              </article>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <article className="rounded-xl border border-blue-100 p-4">
                <h3 className="text-base font-semibold text-slate-900">Prescription History</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-sm">
                    <thead className="text-slate-500">
                      <tr>
                        <th className="py-2">Diagnosis</th>
                        <th className="py-2">Prescription</th>
                        <th className="py-2">Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {patientPrescriptions.length === 0 ? (
                        <tr>
                          <td className="py-2 text-slate-500" colSpan={3}>No prescriptions available.</td>
                        </tr>
                      ) : (
                        patientPrescriptions.map((record) => (
                          <tr key={record._id} className="border-t border-blue-50">
                            <td className="py-2 text-slate-700">{record.diagnosis || record.problem || "N/A"}</td>
                            <td className="py-2 text-slate-700">{record.prescription || "N/A"}</td>
                            <td className="py-2 text-slate-700">{record.duration || "N/A"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </article>

              <article className="rounded-xl border border-blue-100 p-4">
                <h3 className="text-base font-semibold text-slate-900">Report Summaries</h3>
                <div className="mt-3 space-y-3 max-h-[320px] overflow-y-auto pr-1">
                  {(selectedPatientData?.reports || []).length === 0 ? (
                    <p className="text-sm text-slate-500">No medical reports available.</p>
                  ) : (
                    (selectedPatientData?.reports || []).slice(0, 5).map((report) => (
                      <ReportSummary key={report._id} report={report} />
                    ))
                  )}
                </div>
              </article>
            </div>
          </div>
        )}
      </section>

      <section className="medical-card p-5 xl:col-span-6">
        <h2 className="text-xl font-semibold text-slate-900">Add New Patient</h2>
        <p className="text-sm text-slate-500">Create a new patient account for clinical onboarding.</p>
        <form onSubmit={createPatient} className="mt-4 grid gap-3 md:grid-cols-4">
          <input
            value={newPatient.name}
            onChange={(event) => setNewPatient((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="Full Name"
            className="medical-input"
            required
          />
          <input
            value={newPatient.email}
            onChange={(event) => setNewPatient((prev) => ({ ...prev, email: event.target.value }))}
            placeholder="Email Address"
            type="email"
            className="medical-input"
            required
          />
          <input
            value={newPatient.password}
            onChange={(event) => setNewPatient((prev) => ({ ...prev, password: event.target.value }))}
            placeholder="Temporary Password"
            type="password"
            minLength={8}
            className="medical-input"
            required
          />
          <button
            type="submit"
            disabled={savingPatient}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {savingPatient ? "Creating..." : "Create Patient"}
          </button>
        </form>
        {success ? <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p> : null}
      </section>

      {error ? <p className="xl:col-span-6 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
