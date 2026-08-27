import api from "./client";

export const prescriptionApi = {
  createFromVoice: async (payload) => {
    const res = await api.post("/prescriptions/voice", payload);
    return res.data;
  },
  myList: async () => {
    const res = await api.get("/prescriptions/me");
    return res.data;
  },
  byPatient: async (patientId) => {
    const res = await api.get(`/prescriptions/patient/${patientId}`);
    return res.data;
  }
};
