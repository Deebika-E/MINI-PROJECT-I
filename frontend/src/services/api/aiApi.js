import api from "./client";

export const aiApi = {
  analyze: async (formData) => {
    const res = await api.post("/ai/analyze", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    return res.data;
  }
};
