import { Platform } from "react-native";
import client from "./client";

// A picked file from expo-document-picker: { uri, name, mimeType, file? }.
// On web the picker also gives a real File object, which FormData needs there.
function appendFile(form, field, file) {
  if (file.file) {
    form.append(field, file.file, file.name);
  } else {
    form.append(field, { uri: file.uri, name: file.name, type: file.mimeType || "application/octet-stream" });
  }
}

/**
 * POST api/bugreports (needs a signed-in user). Resolves to the saved report,
 * including its reference number, e.g. { id, reference: "BR-0042", status: "Submitted", ... }.
 */
export function submitBugReport({ category, severity, description, steps, files = [], screenshots = [] }) {
  const form = new FormData();
  form.append("category", category);
  form.append("severity", severity);
  form.append("description", description);
  if (steps) form.append("steps", steps);
  files.forEach((f) => appendFile(form, "files", f));
  screenshots.filter(Boolean).forEach((f) => appendFile(form, "screenshots", f));

  return client.post("bugreports", form, {
    timeout: 120000, // uploads can be up to 40 MB
    // Native needs the multipart header; browsers must set it themselves to include the boundary
    headers: Platform.OS === "web" ? undefined : { "Content-Type": "multipart/form-data" },
  });
}

export const getMyBugReports = () => client.get("bugreports/mine");
export const getBugReport = (id) => client.get(`bugreports/${id}`);
