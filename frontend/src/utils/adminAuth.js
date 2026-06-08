export const ADMIN_TOKEN_KEY = "portfolio-admin-token";

export const getStoredAdminToken = () => localStorage.getItem(ADMIN_TOKEN_KEY) || "";

export const storeAdminToken = (token) => {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
};

export const clearAdminToken = () => {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
};

export const buildAdminHeaders = (token) => (token ? { Authorization: `Bearer ${token}` } : {});
