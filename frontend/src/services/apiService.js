import { authApi } from "./api/authApi";
import { patientApi } from "./api/patientApi";
import { reportApi } from "./api/reportApi";
import { aiApi } from "./api/aiApi";
import { prescriptionApi } from "./api/prescriptionApi";

export const apiService = {
  auth: authApi,
  patients: patientApi,
  reports: reportApi,
  ai: aiApi,
  prescriptions: prescriptionApi
};
