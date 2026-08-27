import { reportApi } from "./api/reportApi";
import { aiApi } from "./api/aiApi";

export const reportService = {
  list: () => reportApi.list(),
  uploadDoctorReport: (formData) => reportApi.createByDoctor(formData),
  analyze: (formData) => aiApi.analyze(formData)
};
