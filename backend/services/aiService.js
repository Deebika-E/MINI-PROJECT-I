const {
  DEFAULT_DATASET_PATH,
  DEFAULT_INDEX_PATH,
  trainKnowledgeIndex,
  loadKnowledgeIndex,
  retrieveKnowledgeExamples
} = require("./localAiKnowledge");

const createDefaultGpTemplate = () => ({
  patient_demographics: {
    name: "",
    date_of_birth: "",
    gender: "",
    identification_number: ""
  },
  medical_history: {
    past_medical_history: "",
    family_history: "",
    social_history: "",
    allergies: ""
  },
  current_clinical_status: {
    chief_complaint: "",
    history_of_present_illness: "",
    medications: ""
  },
  diagnostic_findings: {
    laboratory_tests: "",
    imaging_studies: "",
    specialist_consultations: ""
  },
  assessment: {
    diagnoses: "",
    problem_list: ""
  },
  plan_of_care: {
    treatment_plan: "",
    rehabilitation_plan: "",
    prognosis: ""
  },
  progress_notes: {
    clinical_progress: "",
    updates_to_plan_of_care: ""
  },
  summary_and_recommendations: {
    executive_summary: "",
    recommendations: ""
  }
});

const toSafeString = (value) => String(value || "").trim();

const fillOrPlaceholder = (value) => {
  const safe = toSafeString(value);
  return safe || "Not documented";
};

const toBoolean = (value, defaultValue = false) => {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }
  const lowered = String(value).trim().toLowerCase();
  return ["1", "true", "yes", "on"].includes(lowered);
};

const toPositiveInt = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const sanitizeSummaryText = (text, maxLength = 500) => {
  return toSafeString(text).replace(/\s+/g, " ").slice(0, maxLength);
};

const buildGpNoteText = (summary) => {
  const t = summary.gp_template || createDefaultGpTemplate();
  const d = summary.patient_details || {};
  const r = summary.extracted_report_fields || {};

  return [
    "Patient Demographics:",
    `- Name: ${fillOrPlaceholder(t.patient_demographics.name || d.name)}`,
    `- Date of Birth: ${fillOrPlaceholder(t.patient_demographics.date_of_birth || d.date_of_birth)}`,
    `- Gender: ${fillOrPlaceholder(t.patient_demographics.gender || d.gender)}`,
    `- Identification Number: ${fillOrPlaceholder(t.patient_demographics.identification_number || d.identification_number)}`,
    "",
    "Medical History:",
    `- Past Medical History: ${fillOrPlaceholder(t.medical_history.past_medical_history)}`,
    `- Family History: ${fillOrPlaceholder(t.medical_history.family_history)}`,
    `- Social History: ${fillOrPlaceholder(t.medical_history.social_history)}`,
    `- Allergies: ${fillOrPlaceholder(t.medical_history.allergies)}`,
    "",
    "Current Clinical Status:",
    `- Chief Complaint: ${fillOrPlaceholder(t.current_clinical_status.chief_complaint)}`,
    `- History of Present Illness: ${fillOrPlaceholder(t.current_clinical_status.history_of_present_illness)}`,
    `- Medications: ${fillOrPlaceholder(t.current_clinical_status.medications || r.prescription)}`,
    "",
    "Diagnostic Findings:",
    `- Laboratory Tests: ${fillOrPlaceholder(t.diagnostic_findings.laboratory_tests)}`,
    `- Imaging Studies: ${fillOrPlaceholder(t.diagnostic_findings.imaging_studies)}`,
    `- Specialist Consultations: ${fillOrPlaceholder(t.diagnostic_findings.specialist_consultations)}`,
    "",
    "Assessment:",
    `- Diagnoses: ${fillOrPlaceholder(t.assessment.diagnoses || r.diagnosis)}`,
    `- Problem List: ${fillOrPlaceholder(t.assessment.problem_list)}`,
    "",
    "Plan of Care:",
    `- Treatment Plan: ${fillOrPlaceholder(t.plan_of_care.treatment_plan || r.treatment_notes)}`,
    `- Rehabilitation Plan: ${fillOrPlaceholder(t.plan_of_care.rehabilitation_plan)}`,
    `- Prognosis: ${fillOrPlaceholder(t.plan_of_care.prognosis)}`,
    "",
    "Progress Notes:",
    `- Clinical Progress: ${fillOrPlaceholder(t.progress_notes.clinical_progress)}`,
    `- Updates to Plan of Care: ${fillOrPlaceholder(t.progress_notes.updates_to_plan_of_care)}`,
    "",
    "Summary and Recommendations:",
    `- Executive Summary: ${fillOrPlaceholder(t.summary_and_recommendations.executive_summary || summary.clinical_summary)}`,
    `- Recommendations: ${fillOrPlaceholder(t.summary_and_recommendations.recommendations || summary.recommended_followup)}`
  ].join("\n");
};

const fallbackSummary = {
  clinical_summary: "Unable to generate AI clinical summary. Please review the source report manually.",
  patient_friendly_summary: "We could not auto-summarize this report. Please ask your doctor to explain the findings.",
  risk_flags: ["AI_UNAVAILABLE"],
  recommended_followup: "Schedule a clinician review and monitor symptoms.",
  extracted_report_fields: {
    diagnosis: "",
    treatment_notes: "",
    prescription: "",
    report_type: "General",
    key_findings: []
  },
  patient_details: {
    name: "",
    age: null,
    date_of_birth: "",
    gender: "",
    blood_type: "",
    phone: "",
    address: "",
    identification_number: ""
  },
  gp_template: createDefaultGpTemplate(),
  gp_note_text: ""
};
fallbackSummary.gp_note_text = buildGpNoteText(fallbackSummary);

const findValue = (text, labels) => {
  for (const label of labels) {
    const regex = new RegExp(`${label}\\s*[:\\-]\\s*([^\\n]+)`, "i");
    const match = text.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return "";
};

const detectRiskFlags = (text) => {
  const lowered = String(text || "").toLowerCase();
  const flags = [];
  const keywordMap = [
    { key: "chest pain", flag: "CARDIAC_ALERT" },
    { key: "shortness of breath", flag: "RESPIRATORY_ALERT" },
    { key: "hypoxia", flag: "LOW_OXYGEN" },
    { key: "sepsis", flag: "SEPSIS_RISK" },
    { key: "stroke", flag: "NEURO_ALERT" },
    { key: "high blood pressure", flag: "HYPERTENSION" },
    { key: "critical", flag: "CRITICAL_REVIEW" },
    { key: "tachycardia", flag: "CARDIAC_ALERT" },
    { key: "saturation 88", flag: "LOW_OXYGEN" },
    { key: "hemoglobin 7", flag: "SEVERE_ANEMIA_ALERT" },
    { key: "creatinine", flag: "RENAL_MONITORING" }
  ];

  for (const entry of keywordMap) {
    if (lowered.includes(entry.key)) {
      flags.push(entry.flag);
    }
  }
  return Array.from(new Set(flags));
};

const mergeRiskFlags = (...items) => {
  const merged = new Set();
  for (const item of items) {
    if (!Array.isArray(item)) {
      continue;
    }
    for (const value of item) {
      const safe = toSafeString(value);
      if (safe) {
        merged.add(safe);
      }
    }
  }
  return Array.from(merged);
};

const buildKnowledgeGuidance = (retrievedExamples = []) => {
  if (!retrievedExamples.length) {
    return "";
  }

  const lines = ["Knowledge base examples (use as guidance only):"];
  retrievedExamples.forEach((example, index) => {
    lines.push(`Case ${index + 1}:`);
    lines.push(`- Similarity: ${Number(example.score || 0).toFixed(3)}`);
    lines.push(`- Title: ${sanitizeSummaryText(example.title, 120) || "Untitled"}`);
    lines.push(`- Diagnosis: ${sanitizeSummaryText(example.diagnosis, 160) || "Not documented"}`);
    lines.push(`- Treatment: ${sanitizeSummaryText(example.treatment_notes, 180) || "Not documented"}`);
    lines.push(`- Follow-up: ${sanitizeSummaryText(example.recommended_followup, 180) || "Not documented"}`);
    lines.push(`- Risk Flags: ${(example.risk_flags || []).join(", ") || "None"}`);
    lines.push(`- Context Snippet: ${sanitizeSummaryText(example.text_snippet, 420)}`);
  });
  return lines.join("\n");
};

const buildPrompt = (inputText, retrievedExamples = []) => {
  return [
    "You are a senior GP clinical documentation assistant running locally in a hospital environment.",
    "Output must be strict JSON only.",
    "Never include markdown code fences.",
    "Unknown fields must be empty string, null, or empty array.",
    "Use evidence from the input text and optionally from the similar cases provided.",
    "JSON schema:",
    "{",
    '  "clinical_summary": "string",',
    '  "patient_friendly_summary": "string",',
    '  "risk_flags": ["string"],',
    '  "recommended_followup": "string",',
    '  "extracted_report_fields": {',
    '    "diagnosis": "string",',
    '    "treatment_notes": "string",',
    '    "prescription": "string",',
    '    "report_type": "string",',
    '    "key_findings": ["string"]',
    "  },",
    '  "patient_details": {',
    '    "name": "string",',
    '    "age": number|null,',
    '    "date_of_birth": "string",',
    '    "gender": "string",',
    '    "blood_type": "string",',
    '    "phone": "string",',
    '    "address": "string",',
    '    "identification_number": "string"',
    "  },",
    '  "gp_template": {',
    '    "patient_demographics": {"name":"string","date_of_birth":"string","gender":"string","identification_number":"string"},',
    '    "medical_history": {"past_medical_history":"string","family_history":"string","social_history":"string","allergies":"string"},',
    '    "current_clinical_status": {"chief_complaint":"string","history_of_present_illness":"string","medications":"string"},',
    '    "diagnostic_findings": {"laboratory_tests":"string","imaging_studies":"string","specialist_consultations":"string"},',
    '    "assessment": {"diagnoses":"string","problem_list":"string"},',
    '    "plan_of_care": {"treatment_plan":"string","rehabilitation_plan":"string","prognosis":"string"},',
    '    "progress_notes": {"clinical_progress":"string","updates_to_plan_of_care":"string"},',
    '    "summary_and_recommendations": {"executive_summary":"string","recommendations":"string"}',
    "  },",
    '  "gp_note_text": "string"',
    "}",
    buildKnowledgeGuidance(retrievedExamples),
    "Medical text starts now:",
    inputText
  ]
    .filter(Boolean)
    .join("\n");
};

const parseModelJson = (rawText) => {
  const first = rawText.indexOf("{");
  const last = rawText.lastIndexOf("}");
  if (first === -1 || last === -1) {
    throw new Error("Model response does not contain JSON");
  }
  return JSON.parse(rawText.slice(first, last + 1));
};

const mergeGpTemplate = (template = {}) => {
  const defaults = createDefaultGpTemplate();
  return {
    patient_demographics: { ...defaults.patient_demographics, ...(template.patient_demographics || {}) },
    medical_history: { ...defaults.medical_history, ...(template.medical_history || {}) },
    current_clinical_status: { ...defaults.current_clinical_status, ...(template.current_clinical_status || {}) },
    diagnostic_findings: { ...defaults.diagnostic_findings, ...(template.diagnostic_findings || {}) },
    assessment: { ...defaults.assessment, ...(template.assessment || {}) },
    plan_of_care: { ...defaults.plan_of_care, ...(template.plan_of_care || {}) },
    progress_notes: { ...defaults.progress_notes, ...(template.progress_notes || {}) },
    summary_and_recommendations: { ...defaults.summary_and_recommendations, ...(template.summary_and_recommendations || {}) }
  };
};

const normalizeSummary = (data = {}) => {
  const extractedReportFields = data.extracted_report_fields || {};
  const patientDetails = data.patient_details || {};

  const normalized = {
    clinical_summary: toSafeString(data.clinical_summary) || fallbackSummary.clinical_summary,
    patient_friendly_summary: toSafeString(data.patient_friendly_summary) || fallbackSummary.patient_friendly_summary,
    risk_flags: Array.isArray(data.risk_flags)
      ? data.risk_flags.map((item) => toSafeString(item)).filter(Boolean)
      : fallbackSummary.risk_flags,
    recommended_followup: toSafeString(data.recommended_followup) || fallbackSummary.recommended_followup,
    extracted_report_fields: {
      diagnosis: toSafeString(extractedReportFields.diagnosis),
      treatment_notes: toSafeString(extractedReportFields.treatment_notes),
      prescription: toSafeString(extractedReportFields.prescription),
      report_type: toSafeString(extractedReportFields.report_type) || "General",
      key_findings: Array.isArray(extractedReportFields.key_findings)
        ? extractedReportFields.key_findings.map((item) => toSafeString(item)).filter(Boolean).slice(0, 12)
        : []
    },
    patient_details: {
      name: toSafeString(patientDetails.name),
      age: Number.isFinite(Number(patientDetails.age)) && Number(patientDetails.age) > 0 ? Number(patientDetails.age) : null,
      date_of_birth: toSafeString(patientDetails.date_of_birth),
      gender: toSafeString(patientDetails.gender),
      blood_type: toSafeString(patientDetails.blood_type),
      phone: toSafeString(patientDetails.phone),
      address: toSafeString(patientDetails.address),
      identification_number: toSafeString(patientDetails.identification_number)
    },
    gp_template: mergeGpTemplate(data.gp_template || {}),
    gp_note_text: toSafeString(data.gp_note_text)
  };

  if (!normalized.gp_note_text) {
    normalized.gp_note_text = buildGpNoteText(normalized);
  }

  return normalized;
};

const getTopExample = (retrievedExamples) => (Array.isArray(retrievedExamples) && retrievedExamples.length ? retrievedExamples[0] : null);

const buildHeuristicSummary = (inputText, retrievedExamples = []) => {
  const cleaned = String(inputText || "").trim();
  if (!cleaned) {
    return fallbackSummary;
  }

  const topExample = getTopExample(retrievedExamples);
  const lines = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const topLines = lines.slice(0, 8).join(" ");
  const summaryText = topLines.slice(0, 460) || topExample?.clinical_summary || fallbackSummary.clinical_summary;
  const riskFlags = mergeRiskFlags(
    detectRiskFlags(cleaned),
    topExample?.risk_flags
  );

  const diagnosis = findValue(cleaned, ["Diagnosis", "Impression", "Assessment"]) || topExample?.diagnosis || "";
  const treatmentNotes = findValue(cleaned, ["Treatment", "Plan", "Management"]) || topExample?.treatment_notes || "";
  const prescription = findValue(cleaned, ["Prescription", "Medication", "Rx"]) || topExample?.prescription || "";
  const reportType = findValue(cleaned, ["Report Type", "Visit Type", "Department"]) || topExample?.report_type || "General";

  const patientName = findValue(cleaned, ["Patient Name", "Name"]);
  const dateOfBirth = findValue(cleaned, ["Date of Birth", "DOB"]);
  const idNo = findValue(cleaned, ["Identification Number", "Patient ID", "ID Number"]);
  const ageRaw = findValue(cleaned, ["Age"]);
  const age = Number.isFinite(Number(ageRaw)) && Number(ageRaw) > 0 ? Number(ageRaw) : topExample?.patient_details?.age || null;
  const gender = findValue(cleaned, ["Gender", "Sex"]) || topExample?.patient_details?.gender || "";
  const bloodType = findValue(cleaned, ["Blood Type", "Blood Group"]) || topExample?.patient_details?.blood_type || "";
  const phone = findValue(cleaned, ["Phone", "Mobile", "Contact"]);
  const address = findValue(cleaned, ["Address"]);

  const gpTemplate = createDefaultGpTemplate();
  gpTemplate.patient_demographics = {
    name: patientName,
    date_of_birth: dateOfBirth,
    gender,
    identification_number: idNo
  };
  gpTemplate.medical_history = {
    past_medical_history: findValue(cleaned, ["Past Medical History", "PMH", "Medical History"]),
    family_history: findValue(cleaned, ["Family History"]),
    social_history: findValue(cleaned, ["Social History"]),
    allergies: findValue(cleaned, ["Allergies", "Allergy"])
  };
  gpTemplate.current_clinical_status = {
    chief_complaint: findValue(cleaned, ["Chief Complaint", "Complaint"]),
    history_of_present_illness: findValue(cleaned, ["History of Present Illness", "HPI"]),
    medications: findValue(cleaned, ["Medications", "Current Medications"]) || prescription
  };
  gpTemplate.diagnostic_findings = {
    laboratory_tests: findValue(cleaned, ["Laboratory Tests", "Lab Results"]),
    imaging_studies: findValue(cleaned, ["Imaging Studies", "Imaging", "Radiology"]),
    specialist_consultations: findValue(cleaned, ["Specialist Consultations", "Consultations"])
  };
  gpTemplate.assessment = {
    diagnoses: diagnosis,
    problem_list: findValue(cleaned, ["Problem List", "Problems"])
  };
  gpTemplate.plan_of_care = {
    treatment_plan: treatmentNotes,
    rehabilitation_plan: findValue(cleaned, ["Rehabilitation Plan"]),
    prognosis: findValue(cleaned, ["Prognosis"])
  };
  gpTemplate.progress_notes = {
    clinical_progress: findValue(cleaned, ["Clinical Progress", "Progress Notes"]),
    updates_to_plan_of_care: findValue(cleaned, ["Updates to Plan of Care", "Plan Updates"])
  };
  gpTemplate.summary_and_recommendations = {
    executive_summary: summaryText,
    recommendations: riskFlags.length > 0
      ? "Close GP follow-up advised; monitor symptoms and urgent red flags."
      : (topExample?.recommended_followup || "Routine GP follow-up advised with adherence to treatment.")
  };

  const heuristic = {
    clinical_summary: summaryText,
    patient_friendly_summary: `Summary based on uploaded report: ${summaryText.slice(0, 250)}`,
    risk_flags: riskFlags,
    recommended_followup: gpTemplate.summary_and_recommendations.recommendations,
    extracted_report_fields: {
      diagnosis,
      treatment_notes: treatmentNotes,
      prescription,
      report_type: reportType,
      key_findings: lines.slice(0, 8)
    },
    patient_details: {
      name: patientName,
      age,
      date_of_birth: dateOfBirth,
      gender,
      blood_type: bloodType,
      phone,
      address,
      identification_number: idNo
    },
    gp_template: gpTemplate,
    gp_note_text: ""
  };

  heuristic.gp_note_text = buildGpNoteText(heuristic);
  return heuristic;
};

const getLocalLlmConfig = () => {
  const enabled = toBoolean(process.env.LOCAL_LLM_ENABLED, true);
  const provider = toSafeString(process.env.LOCAL_LLM_PROVIDER || "ollama").toLowerCase();
  const model = toSafeString(process.env.LOCAL_LLM_MODEL || "llama3.2:3b-instruct-q4_K_M");
  const baseUrl = toSafeString(process.env.LOCAL_LLM_BASE_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
  const timeoutMs = toPositiveInt(process.env.LOCAL_LLM_TIMEOUT_MS, 45000);
  return {
    enabled,
    provider,
    model,
    baseUrl,
    timeoutMs
  };
};

const callLocalOllama = async (prompt, config) => {
  const url = `${config.baseUrl}/api/generate`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: config.model,
        prompt,
        stream: false,
        format: "json",
        options: {
          temperature: 0.15,
          top_p: 0.9
        }
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Local model request failed (${response.status})`);
    }

    const payload = await response.json();
    const outputText = toSafeString(payload.response);
    if (!outputText) {
      throw new Error("Local model returned empty output");
    }
    return outputText;
  } finally {
    clearTimeout(timeout);
  }
};

let cachedKnowledgeIndex = null;
let cachedDatasetPath = "";
let cachedIndexPath = "";

const loadOrTrainKnowledgeIndex = () => {
  const datasetPath = process.env.LOCAL_AI_DATASET_PATH || DEFAULT_DATASET_PATH;
  const indexPath = process.env.LOCAL_AI_INDEX_PATH || DEFAULT_INDEX_PATH;

  if (cachedKnowledgeIndex && cachedDatasetPath === String(datasetPath) && cachedIndexPath === String(indexPath)) {
    return cachedKnowledgeIndex;
  }

  let knowledgeIndex = loadKnowledgeIndex({ indexPath });
  if (!knowledgeIndex) {
    try {
      trainKnowledgeIndex({ datasetPath, indexPath });
      knowledgeIndex = loadKnowledgeIndex({ indexPath });
    } catch (_error) {
      knowledgeIndex = null;
    }
  }

  cachedKnowledgeIndex = knowledgeIndex;
  cachedDatasetPath = String(datasetPath);
  cachedIndexPath = String(indexPath);
  return knowledgeIndex;
};

const rebuildKnowledgeIndex = ({ datasetPath, indexPath } = {}) => {
  const result = trainKnowledgeIndex({
    datasetPath: datasetPath || process.env.LOCAL_AI_DATASET_PATH || DEFAULT_DATASET_PATH,
    indexPath: indexPath || process.env.LOCAL_AI_INDEX_PATH || DEFAULT_INDEX_PATH
  });
  cachedKnowledgeIndex = null;
  cachedDatasetPath = "";
  cachedIndexPath = "";
  return result;
};

const generateAiSummary = async (inputText) => {
  const cleaned = toSafeString(inputText);
  if (!cleaned) {
    return fallbackSummary;
  }

  const knowledgeIndex = loadOrTrainKnowledgeIndex();
  const retrievedExamples = retrieveKnowledgeExamples({
    queryText: cleaned,
    knowledgeIndex,
    maxResults: toPositiveInt(process.env.LOCAL_AI_TOP_K, 3),
    minScore: Number.isFinite(Number(process.env.LOCAL_AI_MIN_SCORE)) ? Number(process.env.LOCAL_AI_MIN_SCORE) : 0.08
  });

  const llmConfig = getLocalLlmConfig();
  if (llmConfig.enabled && llmConfig.provider === "ollama") {
    try {
      const prompt = buildPrompt(cleaned, retrievedExamples);
      const rawOutput = await callLocalOllama(prompt, llmConfig);
      const parsed = parseModelJson(rawOutput);
      return normalizeSummary(parsed);
    } catch (_error) {
      return buildHeuristicSummary(cleaned, retrievedExamples);
    }
  }

  return buildHeuristicSummary(cleaned, retrievedExamples);
};

module.exports = {
  generateAiSummary,
  rebuildKnowledgeIndex,
  fallbackSummary
};

