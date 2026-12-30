const SETTINGS_STORAGE_KEY = "attendly-workspace-settings";

export const DEFAULT_WORKSPACE_SETTINGS = {
  organizationName: "Sarthel",
  workdayStart: "09:00",
  workdayEnd: "17:30",
  graceMinutes: 15,
  weeklyTargetHours: 40,
  requireCameraVerification: true,
};

export function loadWorkspaceSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE_SETTINGS;
    const parsed = JSON.parse(raw);
    const savedOrgName =
      !parsed?.organizationName || parsed.organizationName === "Attendly"
        ? DEFAULT_WORKSPACE_SETTINGS.organizationName
        : parsed.organizationName;
    return {
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...parsed,
      organizationName: savedOrgName,
      graceMinutes: Number.isFinite(Number(parsed?.graceMinutes))
        ? Math.max(0, Math.min(60, Number(parsed.graceMinutes)))
        : DEFAULT_WORKSPACE_SETTINGS.graceMinutes,
      weeklyTargetHours: Number.isFinite(Number(parsed?.weeklyTargetHours))
        ? Math.max(10, Math.min(80, Number(parsed.weeklyTargetHours)))
        : DEFAULT_WORKSPACE_SETTINGS.weeklyTargetHours,
    };
  } catch {
    return DEFAULT_WORKSPACE_SETTINGS;
  }
}

export function saveWorkspaceSettings(nextSettings) {
  const normalized = {
    ...DEFAULT_WORKSPACE_SETTINGS,
    ...nextSettings,
  };
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors cleanly.
  }
  return normalized;
}

export function resetWorkspaceSettings() {
  try {
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  return DEFAULT_WORKSPACE_SETTINGS;
}
