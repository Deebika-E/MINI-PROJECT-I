const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const storePath = path.join(__dirname, "..", "data", "local-db.json");

const emptyStore = () => ({
  users: [],
  patientProfiles: [],
  medicalReports: [],
  prescriptions: [],
  refreshTokens: []
});

const clone = (value) => JSON.parse(JSON.stringify(value));

const ensureStoreFile = () => {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(storePath)) {
    fs.writeFileSync(storePath, JSON.stringify(emptyStore(), null, 2), "utf8");
  }
};

const readStore = () => {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(storePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      patientProfiles: Array.isArray(parsed.patientProfiles) ? parsed.patientProfiles : [],
      medicalReports: Array.isArray(parsed.medicalReports) ? parsed.medicalReports : [],
      prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
      refreshTokens: Array.isArray(parsed.refreshTokens) ? parsed.refreshTokens : []
    };
  } catch (_error) {
    const reset = emptyStore();
    fs.writeFileSync(storePath, JSON.stringify(reset, null, 2), "utf8");
    return reset;
  }
};

const writeStore = (store) => {
  ensureStoreFile();
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2), "utf8");
};

const createId = () => crypto.randomBytes(12).toString("hex");
const nowIso = () => new Date().toISOString();

const findUserByEmail = (email) => {
  const normalized = String(email || "").trim().toLowerCase();
  const store = readStore();
  return clone(store.users.find((user) => user.email === normalized) || null);
};

const findUserById = (userId) => {
  const store = readStore();
  return clone(store.users.find((user) => user._id === String(userId)) || null);
};

const listUsersByRole = (role) => {
  const store = readStore();
  return clone(store.users.filter((user) => user.role === role));
};

const createUser = ({ name, email, passwordHash, role = "patient" }) => {
  const store = readStore();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const timestamp = nowIso();
  const user = {
    _id: createId(),
    name: String(name || "").trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    createdAt: timestamp,
    updatedAt: timestamp
  };
  store.users.push(user);
  writeStore(store);
  return clone(user);
};

const updateUserById = (userId, updates = {}) => {
  const store = readStore();
  const index = store.users.findIndex((user) => user._id === String(userId));
  if (index === -1) {
    return null;
  }

  const current = store.users[index];
  const next = {
    ...current,
    ...(updates.name !== undefined ? { name: String(updates.name || "").trim() } : {}),
    ...(updates.email !== undefined ? { email: String(updates.email || "").trim().toLowerCase() } : {}),
    ...(updates.passwordHash !== undefined ? { passwordHash: updates.passwordHash } : {}),
    ...(updates.role !== undefined ? { role: updates.role } : {}),
    updatedAt: nowIso()
  };
  store.users[index] = next;
  writeStore(store);
  return clone(next);
};

const deleteUserById = (userId) => {
  const store = readStore();
  const before = store.users.length;
  store.users = store.users.filter((user) => user._id !== String(userId));
  writeStore(store);
  return store.users.length !== before;
};

const findPatientProfileByUser = (userId) => {
  const store = readStore();
  return clone(store.patientProfiles.find((profile) => profile.user === String(userId)) || null);
};

const upsertPatientProfile = (userId, payload = {}) => {
  const store = readStore();
  const index = store.patientProfiles.findIndex((profile) => profile.user === String(userId));
  const timestamp = nowIso();

  if (index === -1) {
    const profile = {
      _id: createId(),
      user: String(userId),
      demographics: payload.demographics || {},
      history: payload.history || {},
      createdAt: timestamp,
      updatedAt: timestamp
    };
    store.patientProfiles.push(profile);
    writeStore(store);
    return clone(profile);
  }

  const current = store.patientProfiles[index];
  const next = {
    ...current,
    ...(payload.demographics !== undefined ? { demographics: payload.demographics || {} } : {}),
    ...(payload.history !== undefined ? { history: payload.history || {} } : {}),
    updatedAt: timestamp
  };
  store.patientProfiles[index] = next;
  writeStore(store);
  return clone(next);
};

const deletePatientProfileByUser = (userId) => {
  const store = readStore();
  const before = store.patientProfiles.length;
  store.patientProfiles = store.patientProfiles.filter((profile) => profile.user !== String(userId));
  writeStore(store);
  return store.patientProfiles.length !== before;
};

const createReport = (payload) => {
  const store = readStore();
  const timestamp = nowIso();
  const report = {
    _id: createId(),
    patient: String(payload.patient),
    doctor: payload.doctor ? String(payload.doctor) : null,
    fileUrl: payload.fileUrl || "",
    fileName: payload.fileName || "",
    diagnosis: payload.diagnosis || "",
    treatmentNotes: payload.treatmentNotes || "",
    prescription: payload.prescription || "",
    reportType: payload.reportType || "General",
    aiSummary: payload.aiSummary || null,
    createdByPatient: Boolean(payload.createdByPatient),
    createdAt: timestamp,
    updatedAt: timestamp
  };
  store.medicalReports.push(report);
  writeStore(store);
  return clone(report);
};

const findReportById = (reportId) => {
  const store = readStore();
  return clone(store.medicalReports.find((report) => report._id === String(reportId)) || null);
};

const listReports = (query = {}) => {
  const store = readStore();
  const filtered = store.medicalReports.filter((report) => {
    if (query.patient && String(report.patient) !== String(query.patient)) {
      return false;
    }
    if (query.doctor && String(report.doctor || "") !== String(query.doctor)) {
      return false;
    }
    return true;
  });
  return clone(filtered);
};

const updateReportById = (reportId, updates = {}) => {
  const store = readStore();
  const index = store.medicalReports.findIndex((report) => report._id === String(reportId));
  if (index === -1) {
    return null;
  }
  const current = store.medicalReports[index];
  const next = {
    ...current,
    ...updates,
    updatedAt: nowIso()
  };
  store.medicalReports[index] = next;
  writeStore(store);
  return clone(next);
};

const deleteReportsByPatient = (patientId) => {
  const store = readStore();
  const before = store.medicalReports.length;
  store.medicalReports = store.medicalReports.filter((report) => report.patient !== String(patientId));
  writeStore(store);
  return before - store.medicalReports.length;
};

const createPrescription = (payload) => {
  const store = readStore();
  const timestamp = nowIso();
  const prescription = {
    _id: createId(),
    patient: String(payload.patient),
    patientName: payload.patientName || "",
    problem: payload.problem || "",
    diagnosis: payload.diagnosis || "",
    prescription: payload.prescription || "",
    medicines: Array.isArray(payload.medicines) ? payload.medicines : [],
    duration: payload.duration || "",
    doctorId: String(payload.doctorId),
    sourceText: payload.sourceText || "",
    createdAt: timestamp,
    updatedAt: timestamp
  };
  store.prescriptions.push(prescription);
  writeStore(store);
  return clone(prescription);
};

const listPrescriptions = (query = {}) => {
  const store = readStore();
  const filtered = store.prescriptions.filter((record) => {
    if (query.patient && String(record.patient) !== String(query.patient)) {
      return false;
    }
    if (query.doctorId && String(record.doctorId) !== String(query.doctorId)) {
      return false;
    }
    return true;
  });
  return clone(filtered);
};

const createRefreshToken = ({ user, tokenHash, expiresAt }) => {
  const store = readStore();
  const timestamp = nowIso();
  const doc = {
    _id: createId(),
    user: String(user),
    tokenHash,
    expiresAt: new Date(expiresAt).toISOString(),
    revokedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };
  store.refreshTokens.push(doc);
  writeStore(store);
  return clone(doc);
};

const findActiveRefreshTokenByHash = (tokenHash) => {
  const store = readStore();
  return clone(
    store.refreshTokens.find((token) => token.tokenHash === tokenHash && token.revokedAt === null) || null
  );
};

const revokeRefreshTokenByHash = (tokenHash, onlyActive = false) => {
  const store = readStore();
  const timestamp = nowIso();
  let updated = null;

  store.refreshTokens = store.refreshTokens.map((token) => {
    if (token.tokenHash !== tokenHash) {
      return token;
    }
    if (onlyActive && token.revokedAt !== null) {
      return token;
    }
    const next = { ...token, revokedAt: timestamp, updatedAt: timestamp };
    updated = next;
    return next;
  });

  writeStore(store);
  return clone(updated);
};

module.exports = {
  findUserByEmail,
  findUserById,
  listUsersByRole,
  createUser,
  updateUserById,
  deleteUserById,
  findPatientProfileByUser,
  upsertPatientProfile,
  deletePatientProfileByUser,
  createReport,
  findReportById,
  listReports,
  updateReportById,
  deleteReportsByPatient,
  createPrescription,
  listPrescriptions,
  createRefreshToken,
  findActiveRefreshTokenByHash,
  revokeRefreshTokenByHash
};
