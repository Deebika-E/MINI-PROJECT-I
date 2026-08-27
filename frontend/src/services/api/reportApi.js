import api from "./client";

export const reportApi = {
  list: async () => {
    const res = await api.get("/reports");
    return res.data;
  },
  createByDoctor: async (formData) => {
    const res = await api.post("/reports/doctor", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    return res.data;
  },
  createByPatient: async (formData) => {
    const res = await api.post("/reports/patient-upload", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    return res.data;
  }
};
