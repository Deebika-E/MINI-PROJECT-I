import api from "./client";

export const patientApi = {
  list: async () => {
    const res = await api.get("/patients");
    return res.data;
  },
  create: async (payload) => {
    const res = await api.post("/patients", payload);
    return res.data;
  },
  detail: async (id) => {
    const res = await api.get(`/patients/${id}`);
    return res.data;
  },
  update: async (id, payload) => {
    const res = await api.patch(`/patients/${id}`, payload);
    return res.data;
  },
  myProfile: async () => {
    const res = await api.get("/patients/me");
    return res.data;
  }
};
