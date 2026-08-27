import { useEffect, useRef, useState } from "react";
import VoiceRecorder from "../components/VoiceRecorder";
import { patientApi } from "../services/api/patientApi";
import { voiceService } from "../services/voiceService";

const initialParsedState = {
  patientName: "",
  symptoms: "",
  diagnosis: "",
  prescription: "",
  duration: ""
};

export default function VoiceAssistantPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [parsedData, setParsedData] = useState(initialParsedState);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const recorderRef = useRef(null);

  useEffect(() => {
    const loadPatients = async () => {
      try {
        const response = await patientApi.list();
        const list = response?.data || [];
        setPatients(list);
        if (list[0]?._id) {
          setSelectedPatientId(list[0]._id);
        }
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Failed to load patients for voice mapping.");
      }
    };
    loadPatients();
  }, []);

  useEffect(() => {
    setVoiceSupported(voiceService.isSupported());

    recorderRef.current = voiceService.createRecorder({
      onStart: () => setIsRecording(true),
      onEnd: () => setIsRecording(false),
      onError: (errorCode) => {
        setIsRecording(false);
        setError(`Voice recognition error: ${errorCode}`);
      },
      onTranscript: ({ transcript: nextTranscript }) => {
        setTranscript(nextTranscript);
        setParsedData(voiceService.parseTranscript(nextTranscript));
      }
    });

    return () => {
      try {
        recorderRef.current?.stop();
      } catch (_error) {
        // ignore cleanup stop errors
      }
    };
  }, []);

  const onStartRecording = () => {
    setError("");
    setSuccess("");
    try {
      recorderRef.current?.reset?.();
      recorderRef.current?.start?.();
    } catch (_error) {
      setError("Unable to start recording. Please enable microphone permission.");
    }
  };

  const onStopRecording = () => {
    try {
      recorderRef.current?.stop?.();
    } catch (_error) {
      setError("Unable to stop recording.");
    }
  };

  const handleTranscriptChange = (value) => {
    setTranscript(value);
    setParsedData(voiceService.parseTranscript(value));
  };

  const saveVoiceRecord = async () => {
    if (!transcript.trim()) {
      setError("Record or enter transcript before saving.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await voiceService.saveVoicePrescription({
        transcript,
        parsed: parsedData,
        patientId: selectedPatientId || undefined
      });
      const parsed = response?.data?.parsed || {};
      setSuccess(`Saved voice prescription for ${parsed.patientName || "patient"} successfully.`);
      setParsedData({
        patientName: parsed.patientName || "",
        symptoms: parsed.problem || parsed.symptoms || "",
        diagnosis: parsed.diagnosis || "",
        prescription: parsed.prescription || "",
        duration: parsed.duration || ""
      });
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "Failed to save voice prescription.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-5">
      <section className="xl:col-span-3">
        <VoiceRecorder
          supported={voiceSupported}
          isRecording={isRecording}
          transcript={transcript}
          error={error}
          onStart={onStartRecording}
          onStop={onStopRecording}
          onTranscriptChange={handleTranscriptChange}
        />
      </section>

      <section className="medical-card p-5 xl:col-span-2">
        <h2 className="text-xl font-semibold text-slate-900">Parsed Medical Data</h2>
        <p className="text-sm text-slate-500">Structured fields generated dynamically from voice dictation.</p>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Patient Mapping</span>
            <select
              value={selectedPatientId}
              onChange={(event) => setSelectedPatientId(event.target.value)}
              className="medical-input"
            >
              <option value="">Detect from voice only</option>
              {patients.map((patient) => (
                <option key={patient._id} value={patient._id}>
                  {patient.name} ({patient.email})
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3">
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">Patient Name</p>
              <p className="mt-1 text-sm text-slate-700">{parsedData.patientName || "Not detected"}</p>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">Symptoms</p>
              <p className="mt-1 text-sm text-slate-700">{parsedData.symptoms || "Not detected"}</p>
            </div>
            <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">Diagnosis</p>
              <p className="mt-1 text-sm text-slate-700">{parsedData.diagnosis || "Not detected"}</p>
            </div>
            <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">Prescription</p>
              <p className="mt-1 text-sm text-slate-700">{parsedData.prescription || "Not detected"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Duration</p>
              <p className="mt-1 text-sm text-slate-700">{parsedData.duration || "Not detected"}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={saveVoiceRecord}
            disabled={saving}
            className="w-full rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving to Record..." : "Save to Patient Record"}
          </button>

          {success ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p> : null}
        </div>
      </section>
    </div>
  );
}
