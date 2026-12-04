import axios from "axios";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { API_BASE_URL } from "@env";

const API_PORT = 5128;

/**
 * Where the backend is. Uses API_BASE_URL from .env when it's set to a real address.
 * When it's blank (or localhost, which on a phone means the phone itself), the app
 * talks to the backend on the same computer that's serving it through Expo, so Expo Go
 * works on any WiFi without looking up your IP.
 */
function resolveBaseUrl() {
  const configured = (API_BASE_URL || "").trim().replace(/\/+$/, "");
  const isLocalhost = /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(configured);
  if (configured && !(isLocalhost && Platform.OS !== "web")) return configured;

  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = hostUri?.split(":")[0];
  if (host && Platform.OS !== "web") return `http://${host}:${API_PORT}`;

  return configured || `http://localhost:${API_PORT}`;
}

export const API_URL = resolveBaseUrl();

const client = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
});

// Set by SessionContext on sign-in/out; sent as a Bearer token on every request.
let authToken = null;

export function setAuthToken(token) {
  authToken = token || null;
}

client.interceptors.request.use((config) => {
  if (authToken) config.headers.Authorization = `Bearer ${authToken}`;
  return config;
});

function messageFor(error) {
  const { response } = error;
  if (!response) return "Can't reach the server. Check your connection and try again.";
  if (response.status === 404) return "We couldn't find what you were looking for.";
  const { data } = response;
  if (typeof data === "string" && data) return data;
  return data?.message || data?.Message || data?.title || "Something went wrong. Please try again.";
}

// Unwrap data on success; reject with a readable Error (with .status) on failure.
client.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const normalized = new Error(messageFor(error));
    normalized.status = error.response?.status;
    return Promise.reject(normalized);
  }
);

export function uploadFile(path, file) {
  const form = new FormData();
  form.append("file", file);
  return client.post(path, form, { headers: { "Content-Type": "multipart/form-data" } });
}

export default client;
