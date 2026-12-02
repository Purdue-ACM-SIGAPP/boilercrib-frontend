import React, { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import Screen from "../components/Screen";
import ScreenHeader from "../components/ScreenHeader";
import TextField from "../components/TextField";
import Button from "../components/Button";
import FilterChip from "../components/FilterChip";
import useSubmit from "../hooks/useSubmit";
import { submitBugReport } from "../api/bugReports";
import { useSession } from "../context/SessionContext";
import ROUTES from "../navigation/routes";
import { colors, spacing, textStyles } from "../theme";

// Must match BugReport.Categories / Severities in the backend
const CATEGORIES = ["Crash / freeze", "UI glitch", "Performance", "Data loss", "Other"];
const SEVERITIES = ["Low", "Medium", "High", "Critical"];
const SCREENSHOT_SLOTS = ["Screenshot 1", "Screenshot 2", "Screenshot 3"];

// Same limits the backend enforces
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 5;
const ATTACHMENT_TYPES = ["image/png", "image/jpeg", "application/zip", "application/x-zip-compressed"];
const IMAGE_TYPES = ["image/png", "image/jpeg"];

// Tokens your theme may not define yet: fall back to neutral values.
const surface = colors.surface ?? "#FFFFFF";
const border = colors.border ?? "#E5E7EB";
const soft = "#F1F2F4";

// Placeholder icon so this file has no extra dependencies.
function Icon({ glyph, size = 16, color = colors.textMuted }) {
  return <Text style={{ fontSize: size, color }}>{glyph}</Text>;
}

const tooBig = (asset) => asset.size != null && asset.size > MAX_FILE_BYTES;

export default function BugReportScreen({ navigation }) {
  const { token } = useSession();
  const [form, setForm] = useState({
    category: CATEGORIES[0],
    description: "",
    severity: "Medium",
    steps: "",
  });
  const [files, setFiles] = useState([]);
  const [screenshots, setScreenshots] = useState([null, null, null]);
  const [errors, setErrors] = useState({});
  const { submit, submitting, error: submitError } = useSubmit(useCallback(submitBugReport, []));

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  // Same pattern as LoginScreen: spread into TextField.
  const field = (key) => ({
    value: form[key],
    error: errors[key],
    onChangeText: (text) => set(key, text),
  });

  const browseFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ATTACHMENT_TYPES,
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;

    const big = result.assets.filter(tooBig);
    const ok = result.assets.filter((a) => !tooBig(a));
    setFiles((prev) => [...prev, ...ok].slice(0, MAX_ATTACHMENTS));
    setErrors((prev) => ({
      ...prev,
      files: big.length ? `${big.map((a) => a.name).join(", ")} is over 10 MB.` : null,
    }));
  };

  const removeFile = (index) => setFiles((prev) => prev.filter((_, i) => i !== index));

  const pickScreenshot = async (slot) => {
    const result = await DocumentPicker.getDocumentAsync({ type: IMAGE_TYPES, copyToCacheDirectory: true });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (tooBig(asset)) {
      setErrors((prev) => ({ ...prev, files: `${asset.name} is over 10 MB.` }));
      return;
    }
    setScreenshots((prev) => prev.map((s, i) => (i === slot ? asset : s)));
  };

  const removeScreenshot = (slot) => setScreenshots((prev) => prev.map((s, i) => (i === slot ? null : s)));

  const handleSubmit = async () => {
    const nextErrors = {
      description: form.description.trim() ? null : "Describe the issue to continue.",
      files: files.length ? null : "Add at least one attachment to submit this report.",
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    const report = await submit({ ...form, description: form.description.trim(), files, screenshots });
    if (report?.reference) {
      navigation.replace(ROUTES.BUG_REPORT_SUBMITTED, {
        reference: report.reference,
        category: report.category,
        severity: report.severity,
      });
    }
  };

  const problem = errors.files || submitError;

  return (
    <Screen scroll>
      <ScreenHeader title="Bug report form" />
      <Text style={styles.subtitle}>
        Submit a reproducible issue with clear steps and supporting files. Screenshots are
        optional, but attachments are required for secure review.
      </Text>

      {!token ? (
        <View style={styles.notice}>
          <Text style={textStyles.body}>Log in to submit a bug report, so you can track its status.</Text>
          <Button title="Log in" size="sm" onPress={() => navigation.navigate(ROUTES.LOGIN)} />
        </View>
      ) : null}

      <Text style={styles.label}>Issue category</Text>
      <View style={styles.chipRow}>
        {CATEGORIES.map((c) => (
          <FilterChip key={c} label={c} selected={form.category === c} onPress={() => set("category", c)} />
        ))}
      </View>

      <TextField
        label="Description"
        placeholder="What happened?"
        multiline
        numberOfLines={4}
        maxLength={5000}
        {...field("description")}
      />
      {!errors.description ? <Text style={styles.helper}>Required</Text> : null}

      <Text style={styles.label}>Severity</Text>
      <View style={styles.chipRow}>
        {SEVERITIES.map((s) => (
          <FilterChip key={s} label={s} selected={form.severity === s} onPress={() => set("severity", s)} />
        ))}
      </View>

      <TextField
        label="Reproduction steps"
        placeholder="1. Open… 2. Tap…"
        multiline
        numberOfLines={4}
        maxLength={5000}
        {...field("steps")}
      />

      <Text style={styles.label}>Attachment upload</Text>
      <View style={[styles.dropzone, errors.files && styles.dropzoneError]}>
        <View style={styles.uploadCircle}>
          <Icon glyph="↑" size={18} color={colors.primary} />
        </View>
        <Text style={styles.dropTitle}>Upload screenshots or logs</Text>
        <Text style={styles.dropCaption}>
          PNG, JPG, or ZIP up to 10 MB each, {MAX_ATTACHMENTS} at most. Secure attachments are required for review.
        </Text>
        <Button
          title="Browse files"
          variant="ghost"
          size="sm"
          disabled={files.length >= MAX_ATTACHMENTS}
          onPress={browseFiles}
        />
      </View>

      {files.length > 0 ? (
        <>
          <View style={styles.fileRow}>
            {files.map((f, i) => (
              <Pressable key={`${f.uri}-${i}`} style={styles.fileChip} onLongPress={() => removeFile(i)}>
                <Icon glyph="▤" />
                <Text style={styles.fileName} numberOfLines={1}>
                  {f.name}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.hint}>Long-press a file to remove it.</Text>
        </>
      ) : null}

      <Text style={styles.label}>Optional screenshots</Text>
      <View style={styles.shotRow}>
        {SCREENSHOT_SLOTS.map((name, i) => (
          <Pressable
            key={name}
            style={styles.shotCard}
            accessibilityLabel={screenshots[i] ? `Remove ${name}` : `Add ${name}`}
            onPress={() => pickScreenshot(i)}
            onLongPress={() => removeScreenshot(i)}
          >
            {screenshots[i] ? (
              <Image source={{ uri: screenshots[i].uri }} style={styles.shotImage} resizeMode="cover" />
            ) : (
              <View style={styles.shotPlaceholder}>
                <Icon glyph="＋" size={18} />
              </View>
            )}
            <Text style={styles.shotLabel} numberOfLines={1}>
              {screenshots[i] ? screenshots[i].name : name}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Validation feedback</Text>
      <View style={styles.feedback}>
        <Icon glyph={problem ? "!" : "✓"} color={problem ? colors.warning : colors.primary} />
        <Text style={[styles.feedbackText, problem && { color: colors.warning }]}>
          {problem || "Secure attachment upload is enabled and required for this report."}
        </Text>
      </View>

      <Text style={styles.footerNote}>Required fields are validated before submission.</Text>
      <View style={styles.footerButtons}>
        <Button title="Cancel" variant="ghost" onPress={() => navigation.goBack()} />
        <Button title="Submit report" loading={submitting} disabled={!token} onPress={handleSubmit} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { ...textStyles.caption, color: colors.textMuted, marginBottom: spacing.md },
  label: { ...textStyles.body, fontWeight: "700", marginTop: spacing.md, marginBottom: spacing.sm },
  helper: { ...textStyles.caption, color: colors.textMuted, marginTop: spacing.sm },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },

  dropzone: {
    backgroundColor: surface,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: border,
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  dropzoneError: { borderColor: colors.warning },
  uploadCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: soft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  dropTitle: { ...textStyles.body, fontWeight: "700" },
  dropCaption: { ...textStyles.caption, color: colors.textMuted, textAlign: "center", marginVertical: spacing.sm },

  fileRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  fileChip: {
    flexGrow: 1,
    flexBasis: "45%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: border,
    paddingHorizontal: spacing.md,
    height: 36,
  },
  fileName: { ...textStyles.caption, flex: 1 },

  shotRow: { flexDirection: "row", gap: spacing.sm },
  shotCard: { flex: 1, backgroundColor: surface, borderRadius: 12, padding: 6 },
  shotPlaceholder: {
    height: 56,
    borderRadius: 8,
    backgroundColor: soft,
    alignItems: "center",
    justifyContent: "center",
  },
  shotImage: { height: 56, borderRadius: 8, backgroundColor: soft },
  shotLabel: { ...textStyles.caption, color: colors.textMuted, marginTop: 6 },
  hint: { ...textStyles.caption, color: colors.textMuted, marginTop: spacing.sm },
  notice: {
    backgroundColor: surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: border,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },

  feedback: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  feedbackText: { ...textStyles.caption, flex: 1 },

  footerNote: { ...textStyles.caption, color: colors.textMuted, marginTop: spacing.lg },
  footerButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
});
