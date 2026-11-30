
import axios from "axios";
import storage from "../utils/storage";

const configuredBaseURL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");
const baseURL = configuredBaseURL
  ? `${configuredBaseURL.replace(/\/api$/i, "")}/api`
  : undefined;

const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Tự động đính kèm JWT vào các request
api.interceptors.request.use(
  (config) => {
    const token = storage.getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;
