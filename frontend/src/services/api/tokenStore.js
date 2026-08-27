const STORAGE_KEY = "secure_ai_hospital_auth";

export const getStoredAuth = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { user: null, tokens: null };
  } catch (_error) {
    return { user: null, tokens: null };
  }
};

export const setTokens = (user, tokens) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, tokens }));
};

export const clearTokens = () => {
  localStorage.removeItem(STORAGE_KEY);
};
