import api from "./client";

export const authApi = {
  signup: async (payload) => {
    const res = await api.post("/auth/signup", payload);
    return res.data;
  },
  login: async (payload) => {
    const res = await api.post("/auth/login", payload);
    return res.data;
  },
  me: async (accessToken) => {
    const res = await api.get("/auth/me", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return res.data;
  },
  logout: async (refreshToken) => {
    const res = await api.post("/auth/logout", { refreshToken });
    return res.data;
  }
};
