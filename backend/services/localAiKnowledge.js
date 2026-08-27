const fs = require("fs");
const path = require("path");

const BACKEND_ROOT = path.join(__dirname, "..");
const DATA_DIR = path.join(BACKEND_ROOT, "data");
const DEFAULT_DATASET_PATH = path.join(DATA_DIR, "medical_training_dataset.jsonl");
const DEFAULT_INDEX_PATH = path.join(DATA_DIR, "medical_training_index.json");

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "has",
  "he",
  "in",
  "is",
  "it",
  "its",
  "of",
  "on",
  "that",
  "the",
  "to",
  "was",
  "were",
  "will",
  "with",
  "or",
  "this",
  "these",
  "those",
  "into",
  "than",
  "then",
  "they",
  "them",
  "their",
  "you",
  "your",
  "patient",
  "report",
  "medical",
  "clinical"
]);

const toSafeString = (value) => String(value || "").trim();

const toSafeStringArray = (value) => {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item) => toSafeString(item)).filter(Boolean);
};

const ensureDataDir = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
};

const resolveTrainingPath = (targetPath, fallbackAbsPath) => {
  const base = targetPath
    ? (path.isAbsolute(targetPath) ? targetPath : path.resolve(BACKEND_ROOT, targetPath))
    : fallbackAbsPath;

  const normalizedDataDir = (path.resolve(DATA_DIR) + path.sep).toLowerCase();
  const normalizedDataDirRoot = path.resolve(DATA_DIR).toLowerCase();
  const normalizedBase = path.resolve(base).toLowerCase();
  if (!normalizedBase.startsWith(normalizedDataDir) && normalizedBase !== normalizedDataDirRoot) {
    throw new Error(`Path must be inside ${DATA_DIR}: ${targetPath}`);
  }
  return path.resolve(base);
};

const tokenize = (text) => {
  const tokens = toSafeString(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));

  return tokens.slice(0, 5000);
};

const normalizeRecord = (record, index) => {
  if (!record || typeof record !== "object") {
    return null;
  }

  const textFallback = [
    record.clinical_summary,
    record.diagnosis,
    record.treatment_notes,
    record.prescription,
    record.recommended_followup
  ]
    .map((value) => toSafeString(value))
    .filter(Boolean)
    .join("\n");

  const normalized = {
    id: toSafeString(record.id) || `sample-${index + 1}`,
    source: toSafeString(record.source) || "dataset",
    title: toSafeString(record.title) || `Case ${index + 1}`,
    text: toSafeString(record.text || textFallback),
    clinical_summary: toSafeString(record.clinical_summary),
    patient_friendly_summary: toSafeString(record.patient_friendly_summary),
    diagnosis: toSafeString(record.diagnosis),
    treatment_notes: toSafeString(record.treatment_notes),
    prescription: toSafeString(record.prescription),
    report_type: toSafeString(record.report_type) || "General",
    risk_flags: toSafeStringArray(record.risk_flags),
    recommended_followup: toSafeString(record.recommended_followup),
    patient_details: {
      age: Number.isFinite(Number(record?.patient_details?.age)) && Number(record.patient_details.age) > 0
        ? Number(record.patient_details.age)
        : null,
      gender: toSafeString(record?.patient_details?.gender),
      blood_type: toSafeString(record?.patient_details?.blood_type)
    }
  };

  if (!normalized.text) {
    return null;
  }
  return normalized;
};

const readDatasetRecords = ({ datasetPath = DEFAULT_DATASET_PATH } = {}) => {
  ensureDataDir();
  const resolvedPath = resolveTrainingPath(datasetPath, DEFAULT_DATASET_PATH);
  if (!fs.existsSync(resolvedPath)) {
    return { records: [], datasetPath: resolvedPath };
  }

  const raw = fs.readFileSync(resolvedPath, "utf8");
  const lines = raw
    .split(/\r?\n/g)
    .map((line) => line.trim())
    .filter(Boolean);

  const records = [];
  for (let index = 0; index < lines.length; index += 1) {
    try {
      const parsed = JSON.parse(lines[index]);
      const normalized = normalizeRecord(parsed, index);
      if (normalized) {
        records.push(normalized);
      }
    } catch (_error) {
      // Ignore invalid dataset rows and continue training.
    }
  }
  return { records, datasetPath: resolvedPath };
};

const buildTermFrequency = (tokens) => {
  const counts = Object.create(null);
  for (const token of tokens) {
    counts[token] = (counts[token] || 0) + 1;
  }
  return counts;
};

const buildKnowledgeIndex = (records, datasetPath) => {
  const documentFrequency = Object.create(null);
  const documentsWithTokens = records.map((record) => {
    const compositeText = [
      record.text,
      record.clinical_summary,
      record.diagnosis,
      record.treatment_notes,
      record.prescription
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 12000);

    const tokens = tokenize(compositeText);
    const unique = new Set(tokens);
    for (const token of unique) {
      documentFrequency[token] = (documentFrequency[token] || 0) + 1;
    }

    return {
      record,
      tokens
    };
  });

  const totalDocs = documentsWithTokens.length;
  const idf = Object.create(null);
  for (const [token, df] of Object.entries(documentFrequency)) {
    idf[token] = Math.log((totalDocs + 1) / (df + 1)) + 1;
  }

  const documents = documentsWithTokens.map(({ record, tokens }) => {
    const tf = buildTermFrequency(tokens);
    const tokenCount = tokens.length || 1;

    const vector = Object.create(null);
    let normSquared = 0;
    for (const [token, count] of Object.entries(tf)) {
      const weight = (count / tokenCount) * (idf[token] || 0);
      vector[token] = weight;
      normSquared += weight * weight;
    }

    return {
      id: record.id,
      source: record.source,
      title: record.title,
      text_snippet: record.text.slice(0, 1200),
      clinical_summary: record.clinical_summary,
      patient_friendly_summary: record.patient_friendly_summary,
      diagnosis: record.diagnosis,
      treatment_notes: record.treatment_notes,
      prescription: record.prescription,
      report_type: record.report_type,
      risk_flags: record.risk_flags,
      recommended_followup: record.recommended_followup,
      patient_details: record.patient_details,
      vector,
      norm: Math.sqrt(normSquared)
    };
  });

  return {
    version: 1,
    generated_at: new Date().toISOString(),
    dataset_path: datasetPath,
    records_count: records.length,
    vocabulary_size: Object.keys(idf).length,
    idf,
    documents
  };
};

const trainKnowledgeIndex = ({ datasetPath = DEFAULT_DATASET_PATH, indexPath = DEFAULT_INDEX_PATH } = {}) => {
  ensureDataDir();

  const resolvedDatasetPath = resolveTrainingPath(datasetPath, DEFAULT_DATASET_PATH);
  const resolvedIndexPath = resolveTrainingPath(indexPath, DEFAULT_INDEX_PATH);

  const { records } = readDatasetRecords({ datasetPath: resolvedDatasetPath });
  if (records.length === 0) {
    throw new Error(`No valid records found in dataset: ${resolvedDatasetPath}`);
  }

  const index = buildKnowledgeIndex(records, resolvedDatasetPath);
  fs.writeFileSync(resolvedIndexPath, JSON.stringify(index, null, 2), "utf8");

  return {
    datasetPath: resolvedDatasetPath,
    indexPath: resolvedIndexPath,
    records: index.records_count,
    vocabularySize: index.vocabulary_size,
    generatedAt: index.generated_at
  };
};

const loadKnowledgeIndex = ({ indexPath = DEFAULT_INDEX_PATH } = {}) => {
  const resolvedIndexPath = resolveTrainingPath(indexPath, DEFAULT_INDEX_PATH);
  if (!fs.existsSync(resolvedIndexPath)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(resolvedIndexPath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.documents) || !parsed.idf) {
      return null;
    }
    return parsed;
  } catch (_error) {
    return null;
  }
};

const retrieveKnowledgeExamples = ({
  queryText,
  knowledgeIndex,
  maxResults = 3,
  minScore = 0.08
}) => {
  if (!knowledgeIndex || !Array.isArray(knowledgeIndex.documents) || !knowledgeIndex.documents.length) {
    return [];
  }

  const queryTokens = tokenize(queryText);
  if (!queryTokens.length) {
    return [];
  }

  const queryTf = buildTermFrequency(queryTokens);
  const queryVector = Object.create(null);
  const queryTokenCount = queryTokens.length || 1;
  let queryNormSquared = 0;
  for (const [token, count] of Object.entries(queryTf)) {
    const idf = knowledgeIndex.idf[token];
    if (!idf) {
      continue;
    }
    const weight = (count / queryTokenCount) * idf;
    queryVector[token] = weight;
    queryNormSquared += weight * weight;
  }
  const queryNorm = Math.sqrt(queryNormSquared);
  if (!queryNorm) {
    return [];
  }

  const scored = [];
  for (const document of knowledgeIndex.documents) {
    if (!document || !document.vector || !document.norm) {
      continue;
    }
    let dot = 0;
    for (const [token, weight] of Object.entries(queryVector)) {
      const candidateWeight = document.vector[token];
      if (candidateWeight) {
        dot += weight * candidateWeight;
      }
    }
    const score = dot / (queryNorm * document.norm);
    if (Number.isFinite(score) && score >= minScore) {
      scored.push({
        ...document,
        score
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, Math.max(1, maxResults));
};

module.exports = {
  DATA_DIR,
  DEFAULT_DATASET_PATH,
  DEFAULT_INDEX_PATH,
  resolveTrainingPath,
  readDatasetRecords,
  trainKnowledgeIndex,
  loadKnowledgeIndex,
  retrieveKnowledgeExamples
};
