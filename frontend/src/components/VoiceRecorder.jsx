export default function VoiceRecorder({
  supported,
  isRecording,
  transcript,
  error,
  onStart,
  onStop,
  onTranscriptChange
}) {
  return (
    <section className="medical-card p-5">
      <h2 className="text-xl font-semibold text-slate-900">Medical Voice Dictation</h2>
      <p className="mt-1 text-sm text-slate-500">Capture doctor instructions and convert them into patient-ready structured data.</p>

      {!supported ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
          Browser speech recognition is not supported on this device.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onStart}
              disabled={isRecording}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRecording ? "Recording..." : "Start Recording"}
            </button>
            <button
              type="button"
              onClick={onStop}
              disabled={!isRecording}
              className="rounded-xl bg-slate-700 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              Stop Recording
            </button>
          </div>

          <textarea
            rows={6}
            value={transcript}
            onChange={(event) => onTranscriptChange?.(event.target.value)}
            placeholder="Live transcription appears here..."
            className="w-full rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />

          {error ? (
            <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
