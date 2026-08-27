import { useEffect, useMemo, useState } from "react";
import { patientApi } from "../services/api/patientApi";
import { prescriptionApi } from "../services/api/prescriptionApi";

export default function PrescriptionsPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPatients = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await patientApi.list();
        const list = response?.data || [];
        setPatients(list);
        if (list[0]?._id) {
          setSelectedPatientId(list[0]._id);
        }
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Failed to load patient list.");
      } finally {
        setLoading(false);
      }
    };
    loadPatients();
  }, []);

  useEffect(() => {
    const loadRecords = async () => {
      if (!selectedPatientId) {
        setRecords([]);
        return;
      }
      setError("");
      try {
        const response = await prescriptionApi.byPatient(selectedPatientId);
        setRecords(response?.data || []);
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Failed to load prescription records.");
      }
    };
    loadRecords();
  }, [selectedPatientId]);

  const selectedPatient = useMemo(
    () => patients.find((patient) => patient._id === selectedPatientId),
    [patients, selectedPatientId]
  );

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return records;
    }
    return records.filter((record) =>
      [record.problem, record.diagnosis, record.prescription, record.duration]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [records, search]);

  const uniqueMedicines = useMemo(() => {
    return [...new Set(
      filteredRecords
        .flatMap((record) => (Array.isArray(record.medicines) ? record.medicines : []))
        .map((medicine) => String(medicine).trim())
        .filter(Boolean)
    )];
  }, [filteredRecords]);

  return (
    <div className="space-y-6">
      <section className="medical-card p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Patient</span>
            <select
              value={selectedPatientId}
              onChange={(event) => setSelectedPatientId(event.target.value)}
              className="medical-input"
            >
              <option value="">Select Patient</option>
              {patients.map((patient) => (
                <option key={patient._id} value={patient._id}>{patient.name} ({patient.email})</option>
              ))}
            </select>
          </label>

          <label className="block md:col-span-2">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Search Prescriptions</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by diagnosis, medicine, or duration"
              className="medical-input"
            />
          </label>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-4">
        <article className="medical-card p-5 xl:col-span-1">
          <h2 className="text-lg font-semibold text-slate-900">Summary</h2>
          <div className="mt-4 space-y-3 text-sm">
            <p><strong>Selected Patient:</strong> {selectedPatient?.name || "N/A"}</p>
            <p><strong>Total Records:</strong> {filteredRecords.length}</p>
            <p><strong>Distinct Medicines:</strong> {uniqueMedicines.length}</p>
          </div>

          <div className="mt-4">
            <h3 className="text-sm font-semibold text-slate-800">Medicine List</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {uniqueMedicines.length === 0 ? (
                <span className="text-xs text-slate-500">No medicines listed.</span>
              ) : (
                uniqueMedicines.map((medicine) => (
                  <span key={medicine} className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                    {medicine}
                  </span>
                ))
              )}
            </div>
          </div>
        </article>

        <article className="medical-card p-5 xl:col-span-3">
          <h2 className="text-lg font-semibold text-slate-900">Prescription History</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading prescriptions...</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2">Date</th>
                    <th className="py-2">Problem</th>
                    <th className="py-2">Diagnosis</th>
                    <th className="py-2">Prescription</th>
                    <th className="py-2">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td className="py-3 text-slate-500" colSpan={5}>No prescription history available.</td>
                    </tr>
                  ) : (
                    filteredRecords.map((record) => (
                      <tr key={record._id} className="border-t border-blue-50">
                        <td className="py-2 text-slate-500">{new Date(record.createdAt).toLocaleString()}</td>
                        <td className="py-2 text-slate-700">{record.problem || "N/A"}</td>
                        <td className="py-2 text-slate-700">{record.diagnosis || "N/A"}</td>
                        <td className="py-2 text-slate-700">{record.prescription || "N/A"}</td>
                        <td className="py-2 text-slate-700">{record.duration || "N/A"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>

      {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
