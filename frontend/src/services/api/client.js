import axios from "axios";
import { getStoredAuth, setTokens, clearTokens } from "./tokenStore";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
});

api.interceptors.request.use((config) => {
  const stored = getStoredAuth();
  if (stored.tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${stored.tokens.accessToken}`;
  }
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original?._retry) {
      return Promise.reject(error);
    }

    const stored = getStoredAuth();
    if (!stored.tokens?.refreshToken) {
      clearTokens();
      return Promise.reject(error);
    }

    if (!refreshing) {
      refreshing = axios
        .post(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"}/auth/refresh`, {
          refreshToken: stored.tokens.refreshToken
        })
        .then((res) => {
          const nextTokens = {
            accessToken: res.data.data.accessToken,
            refreshToken: res.data.data.refreshToken
          };
          setTokens(stored.user, nextTokens);
          return nextTokens;
        })
        .finally(() => {
          refreshing = null;
        });
    }

    const nextTokens = await refreshing;
    original._retry = true;
    original.headers.Authorization = `Bearer ${nextTokens.accessToken}`;
    return api(original);
  }
);

export default api;
