import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { loginUser, registerUser, saveSession } from "../api/authApi";
import sarthelLogo from "../assets/sarthel-logo.png";

const ROLE_COPY = {
  admin: {
    portal: "Admin Portal",
    description: "Sign in to manage employees, login credentials, and workforce reports.",
  },
  employee: {
    portal: "Employee Portal",
    description: "Sign in with your Employee ID (e.g. EMP-005) or email and password.",
  },
};

export default function AuthPage({ onAuthenticated }) {
  const [authMode, setAuthMode] = useState("login");
  const [selectedRole, setSelectedRole] = useState("employee");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [fullNameError, setFullNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formStatus, setFormStatus] = useState("");
  const [formStatusIsError, setFormStatusIsError] = useState(false);

  const isRegisterMode = authMode === "register";
  const activeRole = ROLE_COPY[selectedRole];

  const clearFeedback = () => {
    setFullNameError("");
    setEmailError("");
    setPasswordError("");
    setFormStatus("");
    setFormStatusIsError(false);
  };

  const switchMode = (nextMode) => {
    if (nextMode === authMode) return;
    setAuthMode(nextMode);
    setPassword("");
    setShowPassword(false);
    clearFeedback();
  };

  const selectRole = (role) => {
    setSelectedRole(role);
    clearFeedback();
  };

  const validateFullName = (value) => {
    const trimmed = value.trim();
    if (!trimmed) return "Please enter your full name.";
    if (trimmed.length < 2) return "Full name must be at least 2 characters.";
    return "";
  };

  const validateIdentifier = (value, role = selectedRole, mode = authMode) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return role === "employee" && mode === "login"
        ? "Please enter your Employee ID or email address."
        : "Please enter your work email address.";
    }
    if (mode === "login" && role === "employee" && /^(?:EMP-)?\d+$/i.test(trimmed)) {
      return "";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return role === "employee" && mode === "login"
        ? "Enter a valid email address or Employee ID (such as EMP-005)."
        : "Enter a valid email address, such as name@company.com.";
    }
    return "";
  };

  const validatePasswordInput = (value, mode = authMode) => {
    if (!value) return "Please enter your password.";
    if (mode === "register" && (!value.trim() || value.length < 6)) {
      return "Password must be at least 6 characters.";
    }
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextFullNameError = isRegisterMode ? validateFullName(fullName) : "";
    const nextEmailError = validateIdentifier(email, selectedRole, authMode);
    const nextPasswordError = validatePasswordInput(password, authMode);

    setFullNameError(nextFullNameError);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormStatus("");
    setFormStatusIsError(false);

    if (nextFullNameError || nextEmailError || nextPasswordError) {
      return;
    }

    setIsLoading(true);
    try {
      if (isRegisterMode) {
        const result = await registerUser({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        const session = {
          role: "employee",
          token: result.token,
          expiresAt: result.expiresAt,
          user: result.user,
        };
        saveSession(session, rememberMe);
        onAuthenticated(session, "/employee/dashboard");
        return;
      }

      const result = await loginUser({
        email: email.trim(),
        password,
        role: selectedRole,
      });

      const resolvedRole = result?.user?.role?.toLowerCase() === "admin" ? "admin" : "employee";
      const session = {
        role: resolvedRole,
        token: result.token,
        expiresAt: result.expiresAt,
        user: result.user,
      };
      saveSession(session, rememberMe);
      onAuthenticated(
        session,
        resolvedRole === "admin" ? "/admin/dashboard" : "/employee/dashboard",
      );
    } catch (error) {
      setFormStatusIsError(true);
      setFormStatus(
        error.message ||
          (isRegisterMode
            ? "Could not complete registration. Please check your details."
            : `Incorrect ${activeRole.portal.toLowerCase()} credentials. Please check your ID/email and password.`),
      );
      if (!isRegisterMode && error.status === 401) {
        setPasswordError("The email/ID or password is not valid for this role.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = (event) => {
    event.preventDefault();
    setFormStatusIsError(false);
    setFormStatus(
      "Password resets are managed by your administrator inside the Employee Directory.",
    );
  };

  const handleRoleKeyDown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      return;
    }

    event.preventDefault();
    const nextRole = selectedRole === "admin" ? "employee" : "admin";
    selectRole(nextRole);

    const nextButton = event.currentTarget.querySelector(
      `[role="radio"][data-role="${nextRole}"]`,
    );
    window.requestAnimationFrame(() => nextButton?.focus());
  };

  return (
    <main className="login-page">
      <section className="brand-panel" aria-label="Sarthel Workforce overview">
        <div className="brand-top-bar">
          <div className="brand-header">
            <div className="brand-mark" aria-hidden="true">
              <img src={sarthelLogo} alt="" className="brand-logo-img" />
            </div>
            <span>Sarthel</span>
          </div>
          <span className="brand-pill">EDITION · 2026</span>
        </div>

        <div className="brand-copy">
          <p className="eyebrow">ENTERPRISE ATTENDANCE &amp; ROSTER</p>
          <h1>
            Workforce clarity, crafted for <em className="hero-serif-accent">modern teams.</em>
          </h1>
          <p className="brand-description">
            Unify employee onboarding, ID-based authentication, schedules, and live team insights in one refined workspace.
          </p>

          <ul className="brand-highlights">
            <li className="glass-card">
              <span className="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20"><path d="M10 2.5 4 5v4.5c0 4 2.5 7 6 8 3.5-1 6-4 6-8V5l-6-2.5Z" /><path d="m7.5 10 1.8 1.8 3.4-3.6" /></svg>
              </span>
              <div>
                <strong>JWT &amp; ID Sign-In</strong>
                <span>Sign in with EMP-xxx ID or work email</span>
              </div>
            </li>
            <li className="glass-card">
              <span className="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20"><path d="M3 7a2 2 0 0 1 2-2h2l1.2-1.5h3.6L13 5h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" /><circle cx="10" cy="11" r="2.6" /></svg>
              </span>
              <div>
                <strong>Camera Punch-In</strong>
                <span>Live webcam snapshot verification</span>
              </div>
            </li>
            <li className="glass-card">
              <span className="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="2" /><path d="M7 9h6M7 12h4" /></svg>
              </span>
              <div>
                <strong>Live SQL Directory</strong>
                <span>Real-time profile &amp; access sync</span>
              </div>
            </li>
            <li className="glass-card">
              <span className="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5l3 1.5" /></svg>
              </span>
              <div>
                <strong>Shift Duration Logs</strong>
                <span>Instant punch-out totals &amp; history</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="product-preview" aria-hidden="true">
          <div className="preview-topbar">
            <div className="preview-dots"><i /><i /><i /></div>
            <div className="preview-url">sarthel.workspace/admin</div>
            <div className="preview-live-tag"><span />Live</div>
          </div>
          <div className="preview-body">
            <aside className="preview-nav">
              <span className="nav-active" />
              <span />
              <span />
              <span />
            </aside>
            <div className="preview-content">
              <div className="preview-heading-row">
                <div className="preview-heading" />
                <div className="preview-chip">+4.2% attendance</div>
              </div>
              <div className="preview-stats">
                <div><small>On-time rate</small><strong>96.4%</strong></div>
                <div><small>Active staff</small><strong>124</strong></div>
                <div><small>Departments</small><strong>8</strong></div>
              </div>
              <div className="preview-split">
                <div className="preview-chart">
                  <div className="chart-bars">
                    <i style={{ height: "54%" }} /><i style={{ height: "72%" }} />
                    <i style={{ height: "64%" }} /><i style={{ height: "86%" }} />
                    <i style={{ height: "78%" }} /><i style={{ height: "94%" }} />
                    <i style={{ height: "82%" }} />
                  </div>
                </div>
                <div className="preview-feed">
                  <div><span className="dot-sky" /><p><strong>EMP-002</strong><small>Checked in · 8:52 AM</small></p></div>
                  <div><span className="dot-emerald" /><p><strong>EMP-005</strong><small>JWT synced · Active</small></p></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          <div className="brand-status-group">
            <span className="status-dot" />
            <span>All systems operational</span>
          </div>
          <span className="brand-version">Attendance API v1 · SQL Server</span>
        </div>
      </section>

      <section className="form-panel" aria-label={isRegisterMode ? "Create account" : "Sign in"}>
        <div className="mobile-brand" aria-hidden="true">
          <div className="brand-mark">
            <img src={sarthelLogo} alt="" className="brand-logo-img" />
          </div>
          <span>Sarthel</span>
        </div>

        <div className="login-card glass-card glass-light">
          <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegisterMode}
              className={!isRegisterMode ? "auth-mode-tab active" : "auth-mode-tab"}
              onClick={() => switchMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegisterMode}
              className={isRegisterMode ? "auth-mode-tab active" : "auth-mode-tab"}
              onClick={() => switchMode("register")}
            >
              Register
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={authMode}
              className="auth-mode-stage"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="login-heading">
            <p className="heading-kicker">
              {isRegisterMode ? "EMPLOYEE REGISTRATION" : activeRole.portal}
            </p>
            <h2>
              {isRegisterMode ? (
                <>Create your <em className="auth-serif-em">account</em></>
              ) : (
                <>Welcome <em className="auth-serif-em">back</em></>
              )}
            </h2>
            <p>
              {isRegisterMode
                ? "Register for instant access to the Employee attendance workspace."
                : activeRole.description}
            </p>
          </div>

          {!isRegisterMode && (
            <div
              className="role-selector"
              role="radiogroup"
              aria-label="Choose a login role"
              onKeyDown={handleRoleKeyDown}
            >
              <button
                type="button"
                role="radio"
                data-role="admin"
                aria-checked={selectedRole === "admin"}
                className={selectedRole === "admin" ? "role-option active" : "role-option"}
                onClick={() => selectRole("admin")}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="3" />
                  <path d="M7 16v-2M12 16v-5M17 16V8" />
                </svg>
                <span>Admin</span>
              </button>
              <button
                type="button"
                role="radio"
                data-role="employee"
                aria-checked={selectedRole === "employee"}
                className={selectedRole === "employee" ? "role-option active" : "role-option"}
                onClick={() => selectRole("employee")}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" />
                </svg>
                <span>Employee</span>
              </button>
            </div>
          )}

          {!isRegisterMode && (
            <p className="role-helper-note">
              {selectedRole === "employee"
                ? "Tip: Sign in with your assigned EMP ID (e.g. EMP-007) or email, or switch to Register."
                : "Admin console manages employee directory, login passwords, and live punch logs."}
            </p>
          )}

          {formStatus && (
            <div
              className={formStatusIsError ? "form-status error" : "form-status"}
              role={formStatusIsError ? "alert" : "status"}
              aria-live="polite"
            >
              {formStatus}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {isRegisterMode && (
              <div className="field-group">
                <label htmlFor="full-name">Full name</label>
                <div className={fullNameError ? "input-shell field-error" : "input-shell"}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" />
                  </svg>
                  <input
                    id="full-name"
                    type="text"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      if (fullNameError) setFullNameError(validateFullName(event.target.value));
                    }}
                    onBlur={() => setFullNameError(validateFullName(fullName))}
                    autoComplete="name"
                    aria-invalid={Boolean(fullNameError)}
                    aria-describedby={fullNameError ? "full-name-error" : undefined}
                  />
                </div>
                {fullNameError && (
                  <p className="field-message" id="full-name-error">{fullNameError}</p>
                )}
              </div>
            )}

            <div className="field-group">
              <label htmlFor="email">
                {!isRegisterMode && selectedRole === "employee"
                  ? "Employee ID or Email"
                  : "Work email"}
              </label>
              <div className={emailError ? "input-shell field-error" : "input-shell"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
                <input
                  id="email"
                  type={!isRegisterMode && selectedRole === "employee" ? "text" : "email"}
                  placeholder={
                    !isRegisterMode && selectedRole === "employee"
                      ? "EMP-005 or name@company.com"
                      : "name@company.com"
                  }
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) {
                      setEmailError(validateIdentifier(event.target.value, selectedRole, authMode));
                    }
                  }}
                  onBlur={() => setEmailError(validateIdentifier(email, selectedRole, authMode))}
                  autoComplete={isRegisterMode ? "email" : "username"}
                  inputMode={!isRegisterMode && selectedRole === "employee" ? "text" : "email"}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? "email-error" : undefined}
                />
              </div>
              {emailError && (
                <p className="field-message" id="email-error">{emailError}</p>
              )}
            </div>

            <div className="field-group">
              <div className="label-row">
                <label htmlFor="password">Password</label>
                {!isRegisterMode && (
                  <a href="#forgot-password" className="text-button" onClick={handleForgotPassword}>
                    Forgot password?
                  </a>
                )}
              </div>
              <div className={passwordError ? "input-shell password-shell field-error" : "input-shell password-shell"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="10" width="14" height="10" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={isRegisterMode ? "Minimum 6 characters" : "Enter your password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) {
                      setPasswordError(validatePasswordInput(event.target.value, authMode));
                    }
                  }}
                  onBlur={() => setPasswordError(validatePasswordInput(password, authMode))}
                  autoComplete={isRegisterMode ? "new-password" : "current-password"}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? "password-error" : undefined}
                />
                <button
                  type="button"
                  className="show-button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {passwordError && (
                <p className="field-message" id="password-error">{passwordError}</p>
              )}
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              <span>Remember me on this device</span>
            </label>

            <button type="submit" className="login-button" disabled={isLoading} aria-busy={isLoading}>
              {isLoading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  {isRegisterMode ? "Creating account..." : "Signing in..."}
                </>
              ) : (
                <>
                  {isRegisterMode ? "Create employee account" : "Sign in"}
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10h12M12 6l4 4-4 4" />
                  </svg>
                </>
              )}
            </button>
          </form>

          <p className="support-text">
            {isRegisterMode ? (
              <>
                Already have an account?{" "}
                <button type="button" className="text-button" onClick={() => switchMode("login")}>
                  Sign in instead
                </button>
              </>
            ) : (
              <>
                New to Sarthel?{" "}
                <button type="button" className="text-button" onClick={() => switchMode("register")}>
                  Register an employee account
                </button>
              </>
            )}
          </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <p className="copyright">© 2026 Sarthel Workforce Systems.</p>
      </section>
    </main>
  );
}
