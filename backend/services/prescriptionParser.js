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
  ten: "10",
  eleven: "11",
  twelve: "12",
  few: "3"
};

const normalizeSpaces = (value) => String(value || "").replace(/\s+/g, " ").trim();

const cleanupPhrase = (value) =>
  normalizeSpaces(value)
    .replace(/^[,.:;\-]+/, "")
    .replace(/\b(?:the|a|an)\b\s+/i, "")
    .replace(/[,.]+$/, "")
    .trim();

const normalizeDuration = (value) => {
  const cleaned = cleanupPhrase(value).toLowerCase();
  if (!cleaned) {
    return "";
  }
  return cleaned.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|few)\b/g,
    (word) => DURATION_WORD_TO_NUMBER[word] || word
  );
};

const extractPatientName = (text) => {
  const normalized = normalizeSpaces(text);
  const namePatterns = [
    /^\s*(?:patient\s+)?([A-Za-z][A-Za-z' -]{0,49}?)\s+(?:has|have|having|with|is|was|reports?|complains?)/i,
    /\b(?:mr|mrs|ms|miss|dr)\.?\s+([A-Za-z][A-Za-z' -]{0,49}?)\s+(?:has|have|with|is|was)/i
  ];

  for (const pattern of namePatterns) {
    const match = normalized.match(pattern);
    if (!match || !match[1]) {
      continue;
    }
    const cleaned = cleanupPhrase(match[1]).replace(/\b(?:mr|mrs|ms|miss|dr)\b\.?/gi, "").trim();
    if (cleaned) {
      return cleaned;
    }
  }

  const fallback = normalized.match(/^([A-Za-z][A-Za-z'-]{1,40})/);
  return fallback ? fallback[1] : "";
};

const extractFirstMatch = (text, patterns) => {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return cleanupPhrase(match[1]);
    }
  }
  return "";
};

const extractDuration = (text) => {
  const patterns = [
    /\bfor\s+((?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|few)\s+(?:hours|hour|days|day|weeks|week|months|month))/i,
    /\bfor\s+((?:today|tomorrow|next\s+\d+\s+(?:day|days|week|weeks|month|months)))/i
  ];
  const duration = extractFirstMatch(text, patterns);
  return normalizeDuration(duration);
};

const extractProblem = (text) => {
  const patterns = [
    /\b(?:has|have|having|with|reports?|complains? of|suffering from)\s+(.+?)(?=\s+(?:diagnosed with|prescribe|prescribed|give|given|start|started|take|takes|for)\b|$)/i
  ];
  return extractFirstMatch(text, patterns);
};

const extractDiagnosis = (text) => {
  const patterns = [
    /\bdiagnosed with\s+(.+?)(?=\s+(?:prescribe|prescribed|give|given|start|started|take|takes|for)\b|$)/i
  ];
  return extractFirstMatch(text, patterns);
};

const extractPrescription = (text) => {
  const patterns = [
    /\b(?:prescribe|prescribed|give|given|start on|started on|start|started|recommend|recommended|take|takes)\s+(.+?)(?=\s+for\b|$)/i,
    /\bon\s+(.+?)(?=\s+for\b|$)/i
  ];
  return extractFirstMatch(text, patterns);
};

const extractMedicines = (prescription) => {
  const cleaned = cleanupPhrase(prescription).replace(/\b(?:tablet|tablets|capsule|capsules|syrup)\b/gi, "").trim();
  if (!cleaned) {
    return [];
  }

  const parts = cleaned
    .split(/\s*(?:,| and | \+ )\s*/i)
    .map((item) => cleanupPhrase(item))
    .filter(Boolean);

  return [...new Set(parts)];
};

const parsePrescriptionText = (text) => {
  const normalizedText = normalizeSpaces(text);
  const patientName = extractPatientName(normalizedText);
  const diagnosis = extractDiagnosis(normalizedText);
  const problem = extractProblem(normalizedText) || diagnosis;
  const prescription = extractPrescription(normalizedText);
  const medicines = extractMedicines(prescription);
  const duration = extractDuration(normalizedText);

  return {
    patientName,
    symptoms: problem,
    problem,
    diagnosis: diagnosis || problem,
    prescription,
    medicines,
    duration,
    sourceText: normalizedText
  };
};

module.exports = {
  parsePrescriptionText
};
