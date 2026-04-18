import axios from "axios";

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

export const api = axios.create({
  baseURL:
    baseURL && baseURL.length > 0
      ? baseURL
      : import.meta.env.DEV
        ? "/api"
        : "http://localhost:5000/api",
  timeout: 15000
});

