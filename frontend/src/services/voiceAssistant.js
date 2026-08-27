import { prescriptionApi } from "./api/prescriptionApi";

const DURATION_WORD_TO_NUMBER = {
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10"
};

const normalize = (value) => String(value || "").replace(/\s+/g, " ").trim();

const extract = (text, patterns) => {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return normalize(match[1]).replace(/[,.]+$/, "");
    }
  }
  return "";
};

const normalizeDuration = (value) => {
  const cleaned = normalize(value).toLowerCase();
  if (!cleaned) {
    return "";
  }
  return cleaned.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (word) => DURATION_WORD_TO_NUMBER[word] || word);
};

export const parseVoiceTranscript = (text) => {
  const normalized = normalize(text);
  const patientName = extract(normalized, [
    /^\s*(?:patient\s+)?([A-Za-z][A-Za-z' -]{0,49}?)\s+(?:has|have|having|with|is|reports?|complains?)/i
  ]);
  const problem = extract(normalized, [
    /\b(?:has|have|having|with|reports?|complains? of)\s+(.+?)(?=\s+(?:prescribe|prescribed|give|given|start|started|take|takes|for)\b|$)/i
  ]);
  const diagnosis = extract(normalized, [
    /\bdiagnosed with\s+(.+?)(?=\s+(?:prescribe|prescribed|give|given|start|started|take|takes|for)\b|$)/i
  ]) || problem;
  const prescription = extract(normalized, [
    /\b(?:prescribe|prescribed|give|given|start|started|take|takes|recommend|recommended)\s+(.+?)(?=\s+for\b|$)/i
  ]);
  const duration = normalizeDuration(
    extract(normalized, [
      /\bfor\s+((?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:hours|hour|days|day|weeks|week|months|month))/i
    ])
  );
  const medicines = prescription
    ? [...new Set(prescription.split(/\s*(?:,| and )\s*/i).map((item) => normalize(item)).filter(Boolean))]
    : [];

  return {
    patientName,
    symptoms: problem,
    problem,
    diagnosis,
    prescription,
    medicines,
    duration
  };
};

export const isSpeechRecognitionSupported = () =>
  Boolean(window?.SpeechRecognition || window?.webkitSpeechRecognition);

export const createVoiceAssistant = ({
  lang = "en-US",
  interimResults = true,
  continuous = true,
  onTranscript,
  onStart,
  onEnd,
  onError
} = {}) => {
  const SpeechRecognition = window?.SpeechRecognition || window?.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    return {
      supported: false,
      start: () => {},
      stop: () => {}
    };
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = interimResults;
  recognition.continuous = continuous;

  let finalTranscript = "";

  recognition.onstart = () => {
    if (typeof onStart === "function") {
      onStart();
    }
  };

  recognition.onend = () => {
    if (typeof onEnd === "function") {
      onEnd();
    }
  };

  recognition.onerror = (event) => {
    if (typeof onError === "function") {
      onError(event?.error || "speech-recognition-error");
    }
  };

  recognition.onresult = (event) => {
    let interimTranscript = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const transcriptPart = event.results[index][0]?.transcript || "";
      if (event.results[index].isFinal) {
        finalTranscript += `${transcriptPart} `;
      } else {
        interimTranscript += transcriptPart;
      }
    }

    const transcript = normalize(`${finalTranscript} ${interimTranscript}`);
    if (typeof onTranscript === "function") {
      onTranscript({
        transcript,
        finalTranscript: normalize(finalTranscript),
        interimTranscript: normalize(interimTranscript)
      });
    }
  };

  return {
    supported: true,
    start: () => recognition.start(),
    stop: () => recognition.stop(),
    reset: () => {
      finalTranscript = "";
    }
  };
};

export const sendVoicePrescription = async ({ transcript, parsed, patientId }) => {
  return prescriptionApi.createFromVoice({
    transcript,
    parsed,
    ...(patientId ? { patientId } : {})
  });
};
