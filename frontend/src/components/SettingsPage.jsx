import { useState } from "react";
import {
  DEFAULT_WORKSPACE_SETTINGS,
  resetWorkspaceSettings,
  saveWorkspaceSettings,
} from "../utils/workspaceSettings";

export default function SettingsPage({
  settings,
  onSettingsChange,
  user,
  employeesCount,
  attendanceCount,
  employeesError,
  onTestConnectivity,
  isTestingApi,
}) {
  const [draft, setDraft] = useState(settings);
  const [notice, setNotice] = useState("");

  const handleSave = (event) => {
    event.preventDefault();
    const saved = saveWorkspaceSettings({
      ...draft,
      organizationName: draft.organizationName.trim() || DEFAULT_WORKSPACE_SETTINGS.organizationName,
    });
    setDraft(saved);
    onSettingsChange(saved);
    setNotice("Workspace policy settings saved locally.");
  };

  const handleReset = () => {
    const reset = resetWorkspaceSettings();
    setDraft(reset);
    onSettingsChange(reset);
    setNotice("Restored default workspace policy values.");
  };

  return (
    <section className="workspace-section">
      <div className="dashboard-title">
        <div>
          <p>SYSTEM CONFIGURATION</p>
          <h1>Admin Settings</h1>
        </div>
        <span className={employeesError ? "api-pill offline" : "api-pill online"}>
          <i aria-hidden="true" />
          {employeesError ? "API Offline" : "SQL Connected"}
        </span>
      </div>

      {notice && (
        <div className="employee-notice" role="status" aria-live="polite">
          <div className="banner-lead">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><path d="m7 10 2 2 4-4" /></svg>
            <span>{notice}</span>
          </div>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}>×</button>
        </div>
      )}

      <div className="overview-bottom-grid">
        <article className="dashboard-card glass-surface">
          <div className="card-heading">
            <div>
              <p>WORKSPACE PREFERENCES</p>
              <h2>Attendance &amp; Shift Policies</h2>
            </div>
          </div>
          <form onSubmit={handleSave} className="settings-form">
            <div className="employee-form-grid">
              <div className="employee-form-field employee-form-full">
                <label htmlFor="setting-org-name">Organization display name</label>
                <input
                  id="setting-org-name"
                  value={draft.organizationName}
                  onChange={(event) => setDraft((c) => ({ ...c, organizationName: event.target.value }))}
                  placeholder="Sarthel"
                />
              </div>
              <div className="employee-form-field">
                <label htmlFor="setting-shift-start">Standard shift start</label>
                <input
                  id="setting-shift-start"
                  type="time"
                  value={draft.workdayStart}
                  onChange={(event) => setDraft((c) => ({ ...c, workdayStart: event.target.value }))}
                />
              </div>
              <div className="employee-form-field">
                <label htmlFor="setting-shift-end">Standard shift end</label>
                <input
                  id="setting-shift-end"
                  type="time"
                  value={draft.workdayEnd}
                  onChange={(event) => setDraft((c) => ({ ...c, workdayEnd: event.target.value }))}
                />
              </div>
              <div className="employee-form-field">
                <label htmlFor="setting-grace-mins">Grace window (minutes)</label>
                <input
                  id="setting-grace-mins"
                  type="number"
                  min={0}
                  max={60}
                  value={draft.graceMinutes}
                  onChange={(event) => setDraft((c) => ({ ...c, graceMinutes: Number(event.target.value) }))}
                />
              </div>
              <div className="employee-form-field">
                <label htmlFor="setting-weekly-hours">Weekly target (hours)</label>
                <input
                  id="setting-weekly-hours"
                  type="number"
                  min={10}
                  max={80}
                  value={draft.weeklyTargetHours}
                  onChange={(event) => setDraft((c) => ({ ...c, weeklyTargetHours: Number(event.target.value) }))}
                />
              </div>
              <div className="employee-form-field employee-form-full">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.requireCameraVerification)}
                    onChange={(event) =>
                      setDraft((c) => ({ ...c, requireCameraVerification: event.target.checked }))
                    }
                  />
                  <span>Highlight live webcam selfie verification on punch-in</span>
                </label>
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="modal-cancel" onClick={handleReset}>
                Reset Defaults
              </button>
              <button type="submit" className="modal-submit">
                Save Settings
              </button>
            </div>
          </form>
        </article>

        <article className="dashboard-card glass-surface">
          <div className="card-heading">
            <div>
              <p>SYSTEM &amp; SECURITY</p>
              <h2>Environment Diagnostics</h2>
            </div>
            <button
              type="button"
              className="inline-link-button"
              onClick={onTestConnectivity}
              disabled={isTestingApi}
            >
              {isTestingApi ? "Checking..." : "Test API Sync"}
            </button>
          </div>
          <div className="activity-list">
            <div>
              <span className={employeesError ? "activity-dot gray" : "activity-dot green"} />
              <p>
                <strong>Attendanceapi Connectivity</strong>
                <small>{employeesError || "Backend API responding cleanly via /api proxy"}</small>
              </p>
            </div>
            <div>
              <span className="activity-dot navy" />
              <p>
                <strong>Authenticated Admin Session</strong>
                <small>{user?.fullName || "Admin"} · {user?.email || "admin123@gmail.com"}</small>
              </p>
            </div>
            <div>
              <span className="activity-dot gold" />
              <p>
                <strong>SQL Server Persistence</strong>
                <small>{employeesCount} employee record(s) · {attendanceCount} attendance log(s)</small>
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
