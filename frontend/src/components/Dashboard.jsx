import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  formatDurationMinutes,
  formatPunchDate,
  formatPunchTime,
  getAllAttendance,
  getAttendanceStatus,
  punchIn,
  punchOut,
} from "../api/attendanceApi";
import { formatEmployeeCode, getEmployeeById, getEmployees } from "../api/employeeApi";
import { getAvatarTone, getInitials } from "../utils/avatar";
import { loadWorkspaceSettings } from "../utils/workspaceSettings";
import sarthelLogo from "../assets/sarthel-logo.png";
import {
  AttendanceAnalyticsChart,
  RingGauge,
  WeeklyPulseChart,
} from "./AnalyticsCharts";
import AnimatedNumber from "./AnimatedNumber";
import CameraPunchModal from "./CameraPunchModal";
import DepartmentsPage from "./DepartmentsPage";
import EmployeesPage from "./EmployeesPage";
import ReportsPage from "./ReportsPage";
import SettingsPage from "./SettingsPage";

const SHIFT_DAYS = [
  { code: "MON", day: "Monday", shift: "9:00 AM – 5:30 PM", hours: "8.5h", mode: "On-site", breakWindow: "1:00 PM – 1:45 PM" },
  { code: "TUE", day: "Tuesday", shift: "9:00 AM – 5:30 PM", hours: "8.5h", mode: "On-site", breakWindow: "1:00 PM – 1:45 PM" },
  { code: "WED", day: "Wednesday", shift: "9:00 AM – 5:30 PM", hours: "8.5h", mode: "Hybrid", breakWindow: "1:00 PM – 1:45 PM" },
  { code: "THU", day: "Thursday", shift: "9:00 AM – 5:30 PM", hours: "8.5h", mode: "On-site", breakWindow: "1:00 PM – 1:45 PM" },
  { code: "FRI", day: "Friday", shift: "9:00 AM – 4:30 PM", hours: "7.5h", mode: "Remote", breakWindow: "1:00 PM – 1:45 PM" },
];

export default function Dashboard({ role, user, onLogout, onNavigate, currentPath }) {
  const isAdmin = role === "admin";
  const basePath = isAdmin ? "/admin" : "/employee";

  const activeSection = currentPath === "/admin/employees"
    ? "employees"
    : currentPath === "/admin/departments"
      ? "departments"
      : currentPath.endsWith("/reports")
        ? "reports"
        : currentPath === "/admin/settings"
          ? "settings"
          : currentPath.endsWith("/attendance")
            ? "attendance"
            : currentPath.endsWith("/schedule")
              ? "schedule"
              : "overview";

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [directoryDeptFilter, setDirectoryDeptFilter] = useState("All Departments");
  const [directoryKeySeed, setDirectoryKeySeed] = useState(0);
  const [workspaceSettings, setWorkspaceSettings] = useState(() => loadWorkspaceSettings());

  const [employees, setEmployees] = useState([]);
  const [isEmployeesLoading, setIsEmployeesLoading] = useState(isAdmin);
  const [employeesError, setEmployeesError] = useState("");
  const [employeeProfile, setEmployeeProfile] = useState(null);

  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [activePunchRecord, setActivePunchRecord] = useState(null);
  const [isAttendanceLoading, setIsAttendanceLoading] = useState(true);
  const [attendanceError, setAttendanceError] = useState("");
  const [punchNotice, setPunchNotice] = useState("");
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState("All");

  const [isPunchCameraOpen, setIsPunchCameraOpen] = useState(false);
  const [isPunchSubmitting, setIsPunchSubmitting] = useState(false);
  const [punchSubmitError, setPunchSubmitError] = useState("");
  const [previewPhotoRecord, setPreviewPhotoRecord] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [liveClockStr, setLiveClockStr] = useState(() =>
    new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }),
  );

  const [{ todayLabel, greeting, todayWeekday }] = useState(() => {
    const now = new Date();
    const hour = now.getHours();
    const nextGreeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    return {
      greeting: nextGreeting,
      todayWeekday: now.toLocaleDateString("en-US", { weekday: "long" }),
      todayLabel: now.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    };
  });

  const loadEmployees = useCallback(async () => {
    if (!isAdmin) return;
    setIsEmployeesLoading(true);
    setEmployeesError("");
    try {
      const data = await getEmployees();
      setEmployees(data);
    } catch (error) {
      setEmployeesError(error.message || "Unable to load employees from the backend API.");
    } finally {
      setIsEmployeesLoading(false);
    }
  }, [isAdmin]);

  const userId = user?.userId;
  const employeeId = user?.employeeId;

  const loadAttendance = useCallback(async () => {
    setIsAttendanceLoading(true);
    setAttendanceError("");
    try {
      if (isAdmin) {
        const records = await getAllAttendance();
        setAttendanceRecords(Array.isArray(records) ? records : []);
        setActivePunchRecord(null);
      } else {
        const status = await getAttendanceStatus({
          userId,
          employeeId,
        });
        setActivePunchRecord(status?.activeRecord ?? null);
        setAttendanceRecords(Array.isArray(status?.records) ? status.records : []);
      }
    } catch (error) {
      setAttendanceError(error.message || "Unable to load attendance logs.");
    } finally {
      setIsAttendanceLoading(false);
    }
  }, [isAdmin, userId, employeeId]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;

    getEmployees()
      .then((data) => {
        if (!cancelled) {
          setEmployees(data);
          setEmployeesError("");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setEmployeesError(error.message || "Unable to load employees from the backend API.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsEmployeesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin || !employeeId) return undefined;
    let cancelled = false;

    getEmployeeById(employeeId)
      .then((profile) => {
        if (!cancelled) {
          setEmployeeProfile(profile);
        }
      })
      .catch(() => {
        // Ignore profile lookup errors and fall back to session user fields.
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, employeeId]);

  useEffect(() => {
    if (!isAdmin && !user?.userId && !user?.employeeId) {
      return undefined;
    }

    let cancelled = false;
    const requestPromise = isAdmin
      ? getAllAttendance()
      : getAttendanceStatus({ userId: user?.userId, employeeId: user?.employeeId });

    requestPromise
      .then((result) => {
        if (cancelled) return;
        if (isAdmin) {
          setAttendanceRecords(Array.isArray(result) ? result : []);
          setActivePunchRecord(null);
        } else {
          setActivePunchRecord(result?.activeRecord ?? null);
          setAttendanceRecords(Array.isArray(result?.records) ? result.records : []);
        }
        setAttendanceError("");
      })
      .catch((error) => {
        if (!cancelled) {
          setAttendanceError(error.message || "Unable to load attendance logs.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsAttendanceLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, user?.employeeId, user?.userId]);

  // Automatically recover when the backend API comes back online or the tab regains focus.
  useEffect(() => {
    if (!isAdmin || !employeesError) return undefined;
    let cancelled = false;

    const retryFetch = () => {
      getEmployees()
        .then((data) => {
          if (!cancelled) {
            setEmployees(data);
            setEmployeesError("");
            setIsEmployeesLoading(false);
          }
        })
        .catch(() => {
          // Keep current error state until backend responds.
        });
    };

    const intervalId = window.setInterval(retryFetch, 4000);
    window.addEventListener("focus", retryFetch);
    window.addEventListener("online", retryFetch);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", retryFetch);
      window.removeEventListener("online", retryFetch);
    };
  }, [isAdmin, employeesError]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setLiveClockStr(
        new Date(now).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }),
      );
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!previewPhotoRecord) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setPreviewPhotoRecord(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewPhotoRecord]);

  const activeCount = employees.filter((employee) => employee.isActive).length;
  const loginEnabledCount = employees.filter((employee) => employee.hasLogin).length;
  const activeRate = employees.length > 0 ? Math.round((activeCount / employees.length) * 100) : 0;
  const punchedInCount = attendanceRecords.filter((record) => record.status === "Punched In").length;
  const completedPunchCount = attendanceRecords.filter((record) => record.status === "Completed").length;
  const photoVerifiedCount = attendanceRecords.filter((record) => Boolean(record.punchInPhoto)).length;

  const filteredAttendanceRecords = attendanceRecords.filter((record) => {
    const query = attendanceSearch.trim().toLowerCase();
    const matchesSearch =
      !query ||
      record.employeeName?.toLowerCase().includes(query) ||
      record.employeeCode?.toLowerCase().includes(query) ||
      record.punchInNotes?.toLowerCase().includes(query);
    const matchesStatus =
      attendanceStatusFilter === "All" || record.status === attendanceStatusFilter;
    return matchesSearch && matchesStatus;
  });
  const departmentBreakdown = Object.entries(
    employees.reduce((counts, employee) => {
      const raw = (employee.department || "Unassigned").trim();
      const key =
        raw && raw === raw.toLowerCase()
          ? raw.charAt(0).toUpperCase() + raw.slice(1)
          : raw || "Unassigned";
      counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  const displayName = user?.fullName || (isAdmin ? "Admin" : "Team Member");
  const employeeBadge = isAdmin
    ? "Administrator"
    : user?.employeeId
      ? formatEmployeeCode(user.employeeId)
      : user?.userId
        ? `USR-${String(user.userId).padStart(3, "0")}`
        : "Employee";

  const isPunchedIn = Boolean(activePunchRecord);

  const liveElapsedMinutes = activePunchRecord
    ? Math.max(0, Math.round((nowMs - new Date(activePunchRecord.punchInTime).getTime()) / 60000))
    : 0;

  const totalLoggedMinutes = attendanceRecords.reduce((sum, record) => {
    if (typeof record.totalMinutes === "number") return sum + record.totalMinutes;
    if (!record.punchOutTime && activePunchRecord?.attendanceId === record.attendanceId) {
      return sum + liveElapsedMinutes;
    }
    return sum;
  }, 0);

  const weeklyTargetPercent = Math.min(100, Math.round((totalLoggedMinutes / (40 * 60)) * 100));

  const openPunchInCamera = () => {
    setPunchSubmitError("");
    setAttendanceError("");
    setIsPunchCameraOpen(true);
  };

  const handleConfirmPunchIn = async ({ photoDataUrl, notes }) => {
    setIsPunchSubmitting(true);
    setPunchSubmitError("");
    try {
      const created = await punchIn({
        userId: user?.userId,
        employeeId: user?.employeeId,
        employeeName: displayName,
        photoDataUrl,
        notes,
      });
      setActivePunchRecord(created);
      setAttendanceRecords((current) => [
        created,
        ...current.filter((item) => item.attendanceId !== created.attendanceId),
      ]);
      setNowMs(Date.now());
      setIsPunchCameraOpen(false);
      setPunchNotice(
        created.punchInPhoto
          ? `Punched in with camera verification at ${formatPunchTime(created.punchInTime)}.`
          : `Punched in at ${formatPunchTime(created.punchInTime)}.`,
      );
      return true;
    } catch (error) {
      setPunchSubmitError(error.message || "Could not punch in. Please try again.");
      return false;
    } finally {
      setIsPunchSubmitting(false);
    }
  };

  const handlePunchOut = async () => {
    setIsPunchSubmitting(true);
    setAttendanceError("");
    try {
      const updated = await punchOut({
        userId: user?.userId,
        employeeId: user?.employeeId,
      });
      setActivePunchRecord(null);
      setAttendanceRecords((current) =>
        current.map((item) =>
          item.attendanceId === updated.attendanceId ? updated : item,
        ),
      );
      setPunchNotice(
        `Punched out at ${formatPunchTime(updated.punchOutTime)} · Shift duration: ${formatDurationMinutes(updated.totalMinutes)}.`,
      );
    } catch (error) {
      setAttendanceError(error.message || "Could not punch out. Please try again.");
    } finally {
      setIsPunchSubmitting(false);
    }
  };

  const openDirectoryForDepartment = (departmentName = "All Departments") => {
    setDirectoryDeptFilter(departmentName);
    setDirectoryKeySeed((k) => k + 1);
    onNavigate("/admin/employees");
  };

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <div className="brand-mark" aria-hidden="true">
            <img src={sarthelLogo} alt="" className="brand-logo-img" />
          </div>
          <div className="brand-title-wrap">
            <span>{workspaceSettings.organizationName || "Sarthel"}</span>
            <small>{isAdmin ? "Enterprise Admin" : "Employee Portal"}</small>
          </div>
          <span className="header-breadcrumb" aria-label="Current section">
            <span>Workspace</span>
            <i aria-hidden="true">/</i>
            <strong>
              {activeSection === "employees"
                ? "Employees"
                : activeSection === "departments"
                  ? "Departments"
                  : activeSection === "reports"
                    ? "Reports"
                    : activeSection === "settings"
                      ? "Admin Settings"
                      : activeSection === "attendance"
                        ? isAdmin
                          ? "Attendance"
                          : "My Attendance"
                        : activeSection === "schedule"
                          ? "Schedule"
                          : "Overview"}
            </strong>
          </span>
        </div>

        <div className="header-right">
          <span className="header-date">{todayLabel}</span>
          {isAdmin && (
            <span className={employeesError ? "api-pill offline" : "api-pill online"}>
              <i aria-hidden="true" />
              {isEmployeesLoading ? "Syncing" : employeesError ? "API offline" : "Live API"}
            </span>
          )}
          <div className="header-user-pill">
            <span className={`employee-avatar ${getAvatarTone(displayName)}`}>
              {getInitials(displayName)}
            </span>
            <div>
              <strong>{displayName}</strong>
              <small>{employeeBadge}</small>
            </div>
          </div>
          <button type="button" className="logout-button" aria-label="Logout" title="Logout" onClick={onLogout}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </header>

      <div className={isSidebarCollapsed ? "dashboard-shell collapsed" : "dashboard-shell"}>
        <aside
          className={isSidebarCollapsed ? "dashboard-sidebar collapsed" : "dashboard-sidebar"}
          data-collapsed={isSidebarCollapsed}
          aria-label="Dashboard navigation"
        >
          <div className="sidebar-top-row">
            {!isSidebarCollapsed && <span className="sidebar-label">WORKSPACE</span>}
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!isSidebarCollapsed}
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                {isSidebarCollapsed ? (
                  <path d="m8 5 5 5-5 5" />
                ) : (
                  <path d="m12 5-5 5 5 5" />
                )}
              </svg>
            </button>
          </div>

          <button
            type="button"
            aria-label="Overview"
            title="Overview"
            className={activeSection === "overview" ? "sidebar-link active" : "sidebar-link"}
            onClick={() => onNavigate(`${basePath}/dashboard`)}
          >
            {activeSection === "overview" && (
              <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
            )}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <span className="sidebar-link-text">Overview</span>
          </button>

          <button
            type="button"
            aria-label={isAdmin ? "Attendance" : "My Attendance"}
            title={isAdmin ? "Attendance" : "My Attendance"}
            className={activeSection === "attendance" ? "sidebar-link active" : "sidebar-link"}
            onClick={() => onNavigate(`${basePath}/attendance`)}
          >
            {activeSection === "attendance" && (
              <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
            )}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8" />
              <path d="M12 7v5l3 2" />
            </svg>
            <span className="sidebar-link-text">{isAdmin ? "Attendance" : "My Attendance"}</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                aria-label="Employees"
                title="Employees"
                className={activeSection === "employees" ? "sidebar-link active" : "sidebar-link"}
                onClick={() => openDirectoryForDepartment("All Departments")}
              >
                {activeSection === "employees" && (
                  <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
                )}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="9" cy="8" r="3" />
                  <path d="M3 20c.5-4 2.5-6 6-6s5.5 2 6 6M16 7h5M18.5 4.5v5" />
                </svg>
                <span className="sidebar-link-text">Employees</span>
                {!isEmployeesLoading && !isSidebarCollapsed && (
                  <em className="sidebar-count">{employees.length}</em>
                )}
              </button>

              <button
                type="button"
                aria-label="Departments"
                title="Departments"
                className={activeSection === "departments" ? "sidebar-link active" : "sidebar-link"}
                onClick={() => onNavigate("/admin/departments")}
              >
                {activeSection === "departments" && (
                  <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
                )}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="7" height="16" rx="1.5" />
                  <rect x="14" y="9" width="7" height="11" rx="1.5" />
                </svg>
                <span className="sidebar-link-text">Departments</span>
                {!isEmployeesLoading && !isSidebarCollapsed && (
                  <em className="sidebar-count">{departmentBreakdown.length}</em>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            aria-label="Schedule"
            title="Schedule"
            className={activeSection === "schedule" ? "sidebar-link active" : "sidebar-link"}
            onClick={() => onNavigate(`${basePath}/schedule`)}
          >
            {activeSection === "schedule" && (
              <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
            )}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M8 3v4M16 3v4M3 10h18" />
            </svg>
            <span className="sidebar-link-text">Schedule</span>
          </button>

          <button
            type="button"
            aria-label="Reports & Analytics"
            title="Reports & Analytics"
            className={activeSection === "reports" ? "sidebar-link active" : "sidebar-link"}
            onClick={() => onNavigate(`${basePath}/reports`)}
          >
            {activeSection === "reports" && (
              <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
            )}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 19h16M7 15v-4M12 15V7M17 15v-6" />
            </svg>
            <span className="sidebar-link-text">Reports</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              aria-label="Admin Settings"
              title="Admin Settings"
              className={activeSection === "settings" ? "sidebar-link active" : "sidebar-link"}
              onClick={() => onNavigate("/admin/settings")}
            >
              {activeSection === "settings" && (
                <motion.span layoutId="sidebar-active-bar" className="sidebar-active-bar" aria-hidden="true" />
              )}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
              <span className="sidebar-link-text">Settings</span>
            </button>
          )}

          {!isSidebarCollapsed && (
            <div className="sidebar-footer-card glass-card">
              <p>{isAdmin ? "DATABASE SYNC" : "SHIFT STATUS"}</p>
              <strong>{isAdmin ? "AttendanceDB" : isPunchedIn ? "Punched In" : "Off Shift"}</strong>
              <span>
                {isAdmin
                  ? `${loginEnabledCount} of ${employees.length} with login`
                  : isPunchedIn
                    ? `Since ${formatPunchTime(activePunchRecord.punchInTime)}`
                    : user?.email || "Ready to punch in"}
              </span>
            </div>
          )}
        </aside>

        <section className="dashboard-content">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              className="section-motion-wrap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {isAdmin && activeSection === "employees" ? (
                <EmployeesPage
                  key={`emp-dir-${directoryKeySeed}`}
                  employees={employees}
                  isLoading={isEmployeesLoading}
                  loadError={employeesError}
                  onReload={loadEmployees}
                  onEmployeesChange={setEmployees}
                  initialDepartmentFilter={directoryDeptFilter}
                />
              ) : isAdmin && activeSection === "departments" ? (
                <DepartmentsPage
                  employees={employees}
                  attendanceRecords={attendanceRecords}
                  isLoading={isEmployeesLoading}
                  onSelectDepartmentForDirectory={openDirectoryForDepartment}
                  onNavigate={onNavigate}
                />
              ) : activeSection === "reports" ? (
                <ReportsPage
                  isAdmin={isAdmin}
                  employees={employees}
                  attendanceRecords={attendanceRecords}
                  isLoading={isAttendanceLoading || (isAdmin && isEmployeesLoading)}
                />
              ) : isAdmin && activeSection === "settings" ? (
                <SettingsPage
                  settings={workspaceSettings}
                  onSettingsChange={setWorkspaceSettings}
                  user={user}
                  employeesCount={employees.length}
                  attendanceCount={attendanceRecords.length}
                  employeesError={employeesError}
                  onTestConnectivity={loadEmployees}
                  isTestingApi={isEmployeesLoading}
                />
              ) : activeSection === "attendance" ? (
                <section className="workspace-section">
              <div className="dashboard-title">
                <div>
                  <p>ATTENDANCE LOGS</p>
                  <h1>{isAdmin ? "Live Punch & Roster Logs" : "My Attendance & Camera Punch"}</h1>
                </div>
                <div className="employee-header-actions">
                  <button
                    type="button"
                    className="refresh-employee-button"
                    onClick={loadAttendance}
                    disabled={isAttendanceLoading}
                    aria-label="Refresh attendance logs"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      className={isAttendanceLoading ? "spin-icon" : undefined}
                      aria-hidden="true"
                    >
                      <path d="M16 10a6 6 0 1 1-1.7-4.2M16 3.5V7h-3.5" />
                    </svg>
                    <span>Refresh</span>
                  </button>
                  {!isAdmin && (
                    isPunchedIn ? (
                      <button
                        type="button"
                        className="punch-out-button"
                        onClick={handlePunchOut}
                        disabled={isPunchSubmitting}
                      >
                        {isPunchSubmitting ? "Punching Out..." : "Punch Out"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="add-employee-button"
                        onClick={openPunchInCamera}
                        disabled={isPunchSubmitting}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M3 7a2 2 0 0 1 2-2h2l1.2-1.6h3.6L13 5h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
                          <circle cx="10" cy="11" r="2.8" />
                        </svg>
                        <span>Punch In</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {punchNotice && (
                <div className="employee-notice" role="status" aria-live="polite">
                  <div className="banner-lead">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><path d="m7 10 2 2 4-4" /></svg>
                    <span>{punchNotice}</span>
                  </div>
                  <button type="button" aria-label="Dismiss notification" onClick={() => setPunchNotice("")}>×</button>
                </div>
              )}

              {attendanceError && (
                <div className="employee-error-banner" role="alert">
                  <span>{attendanceError}</span>
                  <button type="button" onClick={loadAttendance} disabled={isAttendanceLoading}>Retry</button>
                </div>
              )}

              {!isAdmin && (
                <div className="employee-attendance-grid">
                  <article className="dashboard-card clock-card">
                    <div className="card-heading">
                      <div>
                        <p>SHIFT TRACKER</p>
                        <h2>{isPunchedIn ? "Currently punched in" : "Ready to start shift"}</h2>
                      </div>
                      <span className={isPunchedIn ? "status-badge active" : "status-badge inactive"}>
                        <i aria-hidden="true" />
                        {isPunchedIn ? "Punched In" : "Off shift"}
                      </span>
                    </div>

                    <div className="punch-status-body">
                      <div className="clock-hero">
                        <strong>
                          {isPunchedIn
                            ? formatPunchTime(activePunchRecord.punchInTime)
                            : attendanceRecords[0]?.punchOutTime
                              ? formatPunchTime(attendanceRecords[0].punchOutTime)
                              : "Not punched in"}
                        </strong>
                        <span>
                          {isPunchedIn
                            ? `Elapsed this shift: ${formatDurationMinutes(liveElapsedMinutes)}`
                            : attendanceRecords[0]?.punchOutTime
                              ? `Last punch out (${formatPunchDate(attendanceRecords[0].punchOutTime)})`
                              : "Click Punch In to capture your photo and start shift"}
                        </span>
                      </div>
                      {isPunchedIn && activePunchRecord?.punchInPhoto && (
                        <button
                          type="button"
                          className="punch-thumb-button"
                          onClick={() => setPreviewPhotoRecord(activePunchRecord)}
                          title="View punch-in camera photo"
                        >
                          <img src={activePunchRecord.punchInPhoto} alt="Punch-in verification" />
                          <span>Verified Photo</span>
                        </button>
                      )}
                    </div>

                    {isPunchedIn ? (
                      <button
                        type="button"
                        className="punch-out-button"
                        onClick={handlePunchOut}
                        disabled={isPunchSubmitting}
                      >
                        {isPunchSubmitting ? "Punching Out..." : "Punch Out"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="add-employee-button"
                        onClick={openPunchInCamera}
                        disabled={isPunchSubmitting}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M3 7a2 2 0 0 1 2-2h2l1.2-1.6h3.6L13 5h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
                          <circle cx="10" cy="11" r="2.8" />
                        </svg>
                        <span>Punch In (Open Camera)</span>
                      </button>
                    )}
                  </article>

                  <article className="dashboard-card">
                    <div className="card-heading">
                      <div>
                        <p>SUMMARY</p>
                        <h2>Session Overview</h2>
                      </div>
                    </div>
                    <div className="activity-list">
                      <div>
                        <span className={isPunchedIn ? "activity-dot green" : "activity-dot gray"} />
                        <p>
                          <strong>{isPunchedIn ? "Active Shift Running" : "No Active Shift"}</strong>
                          <small>
                            {isPunchedIn
                              ? `Started ${formatPunchTime(activePunchRecord.punchInTime)}${activePunchRecord.punchInNotes ? ` · ${activePunchRecord.punchInNotes}` : ""}`
                              : "Camera verification opens automatically on Punch In"}
                          </small>
                        </p>
                      </div>
                      <div>
                        <span className="activity-dot blue" />
                        <p>
                          <strong>Logged Hours</strong>
                          <small>{formatDurationMinutes(totalLoggedMinutes)} across {attendanceRecords.length} punch record(s)</small>
                        </p>
                      </div>
                      <div>
                        <span className="activity-dot gray" />
                        <p>
                          <strong>Verified Account</strong>
                          <small>{employeeBadge} · {user?.email}</small>
                        </p>
                      </div>
                    </div>
                  </article>
                </div>
              )}

              <div className="directory-strip" aria-label="Attendance summary">
                <div className="strip-stat">
                  <span>Total logs</span>
                  <strong>{isAttendanceLoading ? "—" : attendanceRecords.length}</strong>
                </div>
                <div className="strip-stat">
                  <span>Punched in now</span>
                  <strong className="text-emerald">{isAttendanceLoading ? "—" : punchedInCount}</strong>
                </div>
                <div className="strip-stat">
                  <span>Completed shifts</span>
                  <strong>{isAttendanceLoading ? "—" : completedPunchCount}</strong>
                </div>
                <div className="strip-stat">
                  <span>Camera verified</span>
                  <strong className="text-blue">{isAttendanceLoading ? "—" : photoVerifiedCount}</strong>
                </div>
              </div>

              <article className="dashboard-card attendance-history-card">
                <div className="card-heading">
                  <div>
                    <p>{isAdmin ? "ALL PUNCH RECORDS" : "PUNCH HISTORY"}</p>
                    <h2>
                      {isAdmin
                        ? `Punch Activity Logs (${filteredAttendanceRecords.length})`
                        : `My Punch Records (${filteredAttendanceRecords.length})`}
                    </h2>
                  </div>
                  <span>Stored in AttendanceDB</span>
                </div>
                <div className="attendance-filter-bar">
                  <div className="employee-search">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="11" cy="11" r="6" />
                      <path d="m16 16 4 4" />
                    </svg>
                    <input
                      type="search"
                      value={attendanceSearch}
                      onChange={(event) => setAttendanceSearch(event.target.value)}
                      placeholder={
                        isAdmin
                          ? "Filter by employee name, EMP ID, or note"
                          : "Filter by work note or ID"
                      }
                      aria-label="Filter attendance logs"
                    />
                    {attendanceSearch && (
                      <button
                        type="button"
                        className="search-clear"
                        aria-label="Clear attendance filter"
                        onClick={() => setAttendanceSearch("")}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <div className="status-chips" role="group" aria-label="Filter punch status">
                    {["All", "Punched In", "Completed"].map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        className={attendanceStatusFilter === statusOption ? "status-chip active" : "status-chip"}
                        onClick={() => setAttendanceStatusFilter(statusOption)}
                      >
                        {statusOption}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="employee-table-wrap">
                  <table className="employee-table attendance-log-table">
                    <thead>
                      <tr>
                        {isAdmin && <th>Employee</th>}
                        <th>Date</th>
                        <th>Punch In</th>
                        <th>Punch Out</th>
                        <th>Duration</th>
                        <th>Note</th>
                        <th>Camera</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isAttendanceLoading &&
                        [0, 1, 2].map((skeletonIdx) => (
                          <tr key={skeletonIdx} className="skeleton-row">
                            {isAdmin && (
                              <td>
                                <div className="employee-person">
                                  <span className="skeleton-circle" />
                                  <div className="skeleton-stack">
                                    <span className="skeleton-pill w-md" />
                                    <span className="skeleton-pill w-xs" />
                                  </div>
                                </div>
                              </td>
                            )}
                            <td><span className="skeleton-pill w-sm" /></td>
                            <td><span className="skeleton-pill w-xs" /></td>
                            <td><span className="skeleton-pill w-xs" /></td>
                            <td><span className="skeleton-pill w-xs" /></td>
                            <td><span className="skeleton-pill w-md" /></td>
                            <td><span className="skeleton-pill w-xs" /></td>
                            <td><span className="skeleton-pill w-sm" /></td>
                          </tr>
                        ))}
                      {!isAttendanceLoading && filteredAttendanceRecords.map((record) => (
                        <tr key={record.attendanceId}>
                          {isAdmin && (
                            <td>
                              <div className="employee-person">
                                <span className={`employee-avatar ${getAvatarTone(record.employeeName)}`}>
                                  {getInitials(record.employeeName)}
                                </span>
                                <div className="employee-person-meta">
                                  <strong>{record.employeeName}</strong>
                                  <small>{record.employeeCode}</small>
                                </div>
                              </div>
                            </td>
                          )}
                          <td>{formatPunchDate(record.punchInTime)}</td>
                          <td className="mono-value">{formatPunchTime(record.punchInTime)}</td>
                          <td className="mono-value">{formatPunchTime(record.punchOutTime)}</td>
                          <td className="mono-value">
                            {record.punchOutTime
                              ? formatDurationMinutes(record.totalMinutes)
                              : isPunchedIn && activePunchRecord?.attendanceId === record.attendanceId
                                ? `${formatDurationMinutes(liveElapsedMinutes)} (live)`
                                : "In progress"}
                          </td>
                          <td className="attendance-note-cell" title={record.punchInNotes || record.punchOutNotes || ""}>
                            {record.punchInNotes || record.punchOutNotes || "—"}
                          </td>
                          <td>
                            {record.punchInPhoto ? (
                              <button
                                type="button"
                                className="photo-log-chip"
                                onClick={() => setPreviewPhotoRecord(record)}
                              >
                                <img src={record.punchInPhoto} alt={`${record.employeeName} punch-in`} />
                                <span>View</span>
                              </button>
                            ) : (
                              <span className="access-pill unset">No photo</span>
                            )}
                          </td>
                          <td>
                            <span className={`status-badge ${record.status === "Punched In" ? "active" : "inactive"}`}>
                              <i aria-hidden="true" />
                              {record.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!isAttendanceLoading && filteredAttendanceRecords.length === 0 && (
                    <div className="empty-employees">
                      <strong>No punch records found</strong>
                      <span>
                        {attendanceRecords.length > 0
                          ? "Try clearing your search or status filter."
                          : isAdmin
                            ? "When employees punch in with the camera, their logs and snapshots appear here."
                            : "Click Punch In to capture a camera verification photo and start tracking your shift."}
                      </span>
                    </div>
                  )}
                </div>
              </article>

              {isAdmin && (
                <article className="dashboard-card attendance-history-card">
                  <div className="card-heading">
                    <div>
                      <p>LIVE DIRECTORY ROSTER</p>
                      <h2>Active Workforce ({activeCount})</h2>
                    </div>
                    <button
                      type="button"
                      className="inline-link-button"
                      onClick={() => onNavigate("/admin/employees")}
                    >
                      Manage employees →
                    </button>
                  </div>
                  <div className="roster-list">
                    {employees.length === 0 ? (
                      <p className="roster-empty">
                        {isEmployeesLoading ? "Loading workforce..." : "No employees in directory yet."}
                      </p>
                    ) : (
                      employees.map((employee) => (
                        <div key={employee.employeeId} className="roster-item">
                          <div className="employee-person">
                            <span className={`employee-avatar ${getAvatarTone(employee.name)}`}>
                              {getInitials(employee.name)}
                            </span>
                            <div className="employee-person-meta">
                              <strong>{employee.name}</strong>
                              <small>{employee.id} · {employee.department}</small>
                            </div>
                          </div>
                          <span className={`status-badge ${employee.isActive ? "active" : "inactive"}`}>
                            <i aria-hidden="true" />
                            {employee.isActive ? "Scheduled" : "Inactive"}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </article>
              )}
            </section>
          ) : activeSection === "schedule" ? (
            <section className="workspace-section">
              <div className="dashboard-title">
                <div>
                  <p>SHIFT SCHEDULE</p>
                  <h1>{isAdmin ? "Team Coverage Schedule" : "My Weekly Schedule"}</h1>
                </div>
                <span className="demo-badge">41.5 hrs / week</span>
              </div>
              <div className="directory-strip" aria-label="Schedule summary">
                <div className="strip-stat">
                  <span>Weekly hours</span>
                  <strong>41.5h</strong>
                </div>
                <div className="strip-stat">
                  <span>Core shift</span>
                  <strong>9:00 – 5:30</strong>
                </div>
                <div className="strip-stat">
                  <span>Lunch break</span>
                  <strong>45 mins</strong>
                </div>
                <div className="strip-stat">
                  <span>Grace window</span>
                  <strong className="text-emerald">15 mins</strong>
                </div>
              </div>
              <div className="schedule-cards-grid">
                {SHIFT_DAYS.map((item) => {
                  const isToday = item.day === todayWeekday;
                  return (
                    <article key={item.day} className={isToday ? "schedule-card today" : "schedule-card"}>
                      <div className="schedule-card-top">
                        <div className="schedule-code-group">
                          <span className="schedule-day-code">{item.code}</span>
                          {isToday && <span className="today-pill">TODAY</span>}
                        </div>
                        <span className={`mode-pill mode-${item.mode.toLowerCase()}`}>
                          <i aria-hidden="true" />
                          {item.mode}
                        </span>
                      </div>
                      <h3>{item.day}</h3>
                      <p className="schedule-time">{item.shift}</p>
                      <p className="schedule-break">Break: {item.breakWindow}</p>
                      <div className="schedule-card-footer">
                        <span>Standard Shift</span>
                        <strong>{item.hours}</strong>
                      </div>
                    </article>
                  );
                })}
              </div>
              <article className="dashboard-card schedule-policy-card">
                <div className="card-heading">
                  <div>
                    <p>ATTENDANCE POLICY</p>
                    <h2>Shift &amp; Verification Guidelines</h2>
                  </div>
                </div>
                <div className="policy-grid">
                  <div className="policy-item">
                    <span>Punch-in requirement</span>
                    <strong>Live camera verification at shift start</strong>
                  </div>
                  <div className="policy-item">
                    <span>Flexible grace period</span>
                    <strong>15 minutes before late flag</strong>
                  </div>
                  <div className="policy-item">
                    <span>Weekly target</span>
                    <strong>40+ logged hours across Mon–Fri</strong>
                  </div>
                  <div className="policy-item">
                    <span>Work arrangement</span>
                    <strong>Hybrid (3 On-site · 1 Hybrid · 1 Remote)</strong>
                  </div>
                </div>
              </article>
            </section>
          ) : (
            <section className="workspace-section">
              <div className="dashboard-hero-banner">
                <div className="hero-banner-copy">
                  <div className="hero-kicker-row">
                    <span className="hero-kicker">
                      <i aria-hidden="true" />
                      {isAdmin ? "EXECUTIVE WORKFORCE OVERVIEW" : "PERSONAL ATTENDANCE PORTAL"}
                    </span>
                    <span className="hero-time-chip">{todayLabel} · {liveClockStr}</span>
                  </div>
                  <h1>{greeting}, <em className="hero-name-accent">{displayName}</em></h1>
                  <p>
                    {isAdmin
                      ? `${employees.length} team members synced with AttendanceDB · ${punchedInCount} currently punched in.`
                      : isPunchedIn
                        ? `Punched in at ${formatPunchTime(activePunchRecord.punchInTime)} (${formatDurationMinutes(liveElapsedMinutes)} elapsed).`
                        : "Ready to start your shift. Punch In opens your camera for quick selfie verification."}
                  </p>
                </div>
                <div className="hero-glass-dock glass-card">
                  <div className="hero-dock-header">
                    <span className="hero-dock-label">
                      <i aria-hidden="true" />
                      {isAdmin ? "LIVE WORKFORCE CONSOLE" : isPunchedIn ? "SHIFT ACTIVE" : "READY TO CLOCK IN"}
                    </span>
                    <span className="hero-badge-pill">
                      {isAdmin ? `${punchedInCount} active` : employeeBadge}
                    </span>
                  </div>
                  <div className="hero-banner-actions">
                    {isAdmin ? (
                      <>
                        <button
                          type="button"
                          className="hero-primary-btn"
                          onClick={() => onNavigate("/admin/employees")}
                        >
                          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
                          <span>Manage Employees</span>
                        </button>
                        <button
                          type="button"
                          className="hero-secondary-btn"
                          onClick={() => onNavigate("/admin/attendance")}
                        >
                          View Punch Logs
                        </button>
                      </>
                    ) : isPunchedIn ? (
                      <button
                        type="button"
                        className="hero-punch-out-btn"
                        onClick={handlePunchOut}
                        disabled={isPunchSubmitting}
                      >
                        <span>{isPunchSubmitting ? "Punching Out..." : "Punch Out"}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="hero-primary-btn"
                        onClick={openPunchInCamera}
                        disabled={isPunchSubmitting}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M3 7a2 2 0 0 1 2-2h2l1.2-1.6h3.6L13 5h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
                          <circle cx="10" cy="11" r="2.8" />
                        </svg>
                        <span>Punch In</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {punchNotice && (
                <div className="employee-notice" role="status" aria-live="polite">
                  <div className="banner-lead">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><path d="m7 10 2 2 4-4" /></svg>
                    <span>{punchNotice}</span>
                  </div>
                  <button type="button" aria-label="Dismiss notification" onClick={() => setPunchNotice("")}>×</button>
                </div>
              )}

              {((isAdmin && employeesError) || (!isAdmin && attendanceError)) && (
                <div className="employee-error-banner" role="alert">
                  <span>{isAdmin ? employeesError : attendanceError}</span>
                  <button
                    type="button"
                    onClick={isAdmin ? loadEmployees : loadAttendance}
                    disabled={isAdmin ? isEmployeesLoading : isAttendanceLoading}
                  >
                    Retry
                  </button>
                </div>
              )}

              <div className="metric-grid">
                {isAdmin ? (
                  <>
                    <article className="metric-card accent-blue">
                      <div className="metric-head">
                        <p>Total employees</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><circle cx="8" cy="7" r="3" /><path d="M2.5 17c.5-3 2.5-4.5 5.5-4.5s5 1.5 5.5 4.5M14 6.5a2.5 2.5 0 0 1 0 5M15.5 12.7c1.8.4 2.7 1.6 3 4.3" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isEmployeesLoading ? "—" : <AnimatedNumber value={employees.length} />}</strong>
                        <svg className="metric-sparkline navy" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 18 14 14 26 15 38 9 50 11 62 4" />
                        </svg>
                      </div>
                      <span className="metric-note positive">
                        {isEmployeesLoading ? "Loading from API" : "Synced with AttendanceDB"}
                      </span>
                    </article>

                    <article className="metric-card accent-emerald">
                      <div className="metric-head">
                        <p>Active employees</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" /><path d="m7 10 2 2 4-4" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isEmployeesLoading ? "—" : <AnimatedNumber value={activeCount} />}</strong>
                        <svg className="metric-sparkline emerald" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 16 14 15 26 12 38 12 50 7 62 5" />
                        </svg>
                      </div>
                      <span className="metric-note positive">
                        {isEmployeesLoading || employees.length === 0
                          ? "Directory status"
                          : `${activeRate}% active rate`}
                      </span>
                    </article>

                    <article className="metric-card accent-indigo">
                      <div className="metric-head">
                        <p>Punched in now</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5l3 1.5" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isAttendanceLoading ? "—" : <AnimatedNumber value={punchedInCount} />}</strong>
                        <svg className="metric-sparkline gold" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 19 14 12 26 16 38 7 50 13 62 8" />
                        </svg>
                      </div>
                      <span className="metric-note">
                        {isAttendanceLoading ? "Checking punches" : `${attendanceRecords.length} total punch logs`}
                      </span>
                    </article>

                    <article className="metric-card accent-slate">
                      <div className="metric-head">
                        <p>Departments</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><rect x="3" y="4" width="6" height="12" rx="1" /><rect x="11" y="8" width="6" height="8" rx="1" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isEmployeesLoading ? "—" : <AnimatedNumber value={departmentBreakdown.length} />}</strong>
                        <svg className="metric-sparkline slate" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 15 14 15 26 11 38 11 50 8 62 8" />
                        </svg>
                      </div>
                      <span className="metric-note">
                        {isEmployeesLoading ? "Loading" : `${loginEnabledCount} accounts with login`}
                      </span>
                    </article>
                  </>
                ) : (
                  <>
                    <article className="metric-card accent-blue">
                      <div className="metric-head">
                        <p>Hours logged</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5l3 1.5" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isAttendanceLoading ? "—" : formatDurationMinutes(totalLoggedMinutes)}</strong>
                        <svg className="metric-sparkline navy" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 18 14 14 26 13 38 9 50 7 62 4" />
                        </svg>
                      </div>
                      <span className="metric-note positive">{workspaceSettings.weeklyTargetHours}h weekly target</span>
                    </article>
                    <article className="metric-card accent-emerald">
                      <div className="metric-head">
                        <p>Current status</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" /><path d="m7 10 2 2 4-4" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isAttendanceLoading ? "—" : isPunchedIn ? "In" : "Out"}</strong>
                        <svg className="metric-sparkline emerald" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 16 14 16 26 10 38 10 50 10 62 6" />
                        </svg>
                      </div>
                      <span className={isPunchedIn ? "metric-note positive" : "metric-note"}>
                        {isPunchedIn ? `Since ${formatPunchTime(activePunchRecord.punchInTime)}` : "Not punched in"}
                      </span>
                    </article>
                    <article className="metric-card accent-indigo">
                      <div className="metric-head">
                        <p>Punch sessions</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><rect x="3.5" y="4" width="13" height="12" rx="2" /><path d="M7 9h6M7 12h4" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{isAttendanceLoading ? "—" : <AnimatedNumber value={attendanceRecords.length} />}</strong>
                        <svg className="metric-sparkline gold" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 19 14 15 26 15 38 10 50 8 62 5" />
                        </svg>
                      </div>
                      <span className="metric-note">Recorded in DB</span>
                    </article>
                    <article className="metric-card accent-slate">
                      <div className="metric-head">
                        <p>Next shift</p>
                        <span className="metric-icon" aria-hidden="true">
                          <svg viewBox="0 0 20 20"><rect x="3" y="4.5" width="14" height="12" rx="2" /><path d="M7 3v3M13 3v3M3 8.5h14" /></svg>
                        </span>
                      </div>
                      <div className="metric-value-row">
                        <strong>{workspaceSettings.workdayStart || "09:00"}</strong>
                        <svg className="metric-sparkline slate" viewBox="0 0 64 22" aria-hidden="true">
                          <path d="M2 12 14 12 26 12 38 12 50 12 62 12" />
                        </svg>
                      </div>
                      <span className="metric-note">Standard shift start</span>
                    </article>
                  </>
                )}
              </div>

              <div className="dashboard-grid bento-3">
                <article className="dashboard-card attendance-card">
                  <div className="card-heading">
                    <div>
                      <p>ATTENDANCE TREND</p>
                      <h2>{isAdmin ? "Weekly workforce pulse" : "Your weekly hours"}</h2>
                    </div>
                    <button
                      type="button"
                      className="inline-link-button"
                      onClick={() => onNavigate(`${basePath}/reports`)}
                    >
                      Analytics →
                    </button>
                  </div>
                  <WeeklyPulseChart
                    attendanceRecords={attendanceRecords}
                    teamSize={isAdmin ? Math.max(1, employees.length) : 1}
                    isAdmin={isAdmin}
                  />
                </article>

                <article className="dashboard-card analytics-card">
                  <div className="card-heading">
                    <div>
                      <p>ATTENDANCE ANALYTICS</p>
                      <h2>Attendance vs. Verification</h2>
                    </div>
                    <button
                      type="button"
                      className="inline-link-button"
                      onClick={() => onNavigate(`${basePath}/reports`)}
                    >
                      Reports →
                    </button>
                  </div>
                  <AttendanceAnalyticsChart
                    attendanceRecords={attendanceRecords}
                    teamSize={isAdmin ? Math.max(1, employees.length) : 1}
                  />
                </article>

                {isAdmin ? (
                  <article className="dashboard-card">
                    <div className="card-heading">
                      <div>
                        <p>TEAMS &amp; READINESS</p>
                        <h2>Department mix</h2>
                      </div>
                      <button
                        type="button"
                        className="inline-link-button"
                        onClick={() => onNavigate("/admin/departments")}
                      >
                        Departments →
                      </button>
                    </div>
                    <RingGauge
                      percent={activeRate}
                      label="Active Workforce Rate"
                      sublabel={`${activeCount} of ${employees.length} currently active`}
                      tone="emerald"
                    />
                    <div className="department-list">
                      {departmentBreakdown.length === 0 ? (
                        <p className="roster-empty">
                          {isEmployeesLoading ? "Loading teams..." : "No departments yet."}
                        </p>
                      ) : (
                        departmentBreakdown.slice(0, 4).map(([department, count]) => {
                          const percent = employees.length
                            ? Math.round((count / employees.length) * 100)
                            : 0;
                          return (
                            <div key={department} className="department-row">
                              <div className="department-row-label">
                                <span>{department}</span>
                                <strong>{count}</strong>
                              </div>
                              <div className="department-track">
                                <i style={{ width: `${percent}%` }} />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </article>
                ) : (
                  <article className="dashboard-card activity-card">
                    <div className="card-heading">
                      <div>
                        <p>TARGET &amp; ACTIVITY</p>
                        <h2>Today</h2>
                      </div>
                      <button
                        type="button"
                        className="inline-link-button"
                        onClick={() => onNavigate("/employee/attendance")}
                      >
                        History →
                      </button>
                    </div>
                    <RingGauge
                      percent={weeklyTargetPercent}
                      label="Weekly Shift Target"
                      sublabel={`${formatDurationMinutes(totalLoggedMinutes)} of ${workspaceSettings.weeklyTargetHours}h logged`}
                      tone="navy"
                    />
                    <div className="activity-list">
                      <div>
                        <span className={isPunchedIn ? "activity-dot green" : "activity-dot blue"} />
                        <p>
                          <strong>
                            {isPunchedIn
                              ? "Punched in"
                              : attendanceRecords[0]
                                ? "Last punch completed"
                                : "Ready to punch in"}
                          </strong>
                          <small>
                            {isPunchedIn
                              ? `${formatPunchTime(activePunchRecord.punchInTime)}${activePunchRecord.punchInPhoto ? " · Photo verified" : ""}`
                              : attendanceRecords[0]
                                ? `${formatPunchTime(attendanceRecords[0].punchInTime)} – ${formatPunchTime(attendanceRecords[0].punchOutTime)}`
                                : "Camera opens automatically when punching in"}
                          </small>
                        </p>
                      </div>
                      <div><span className="activity-dot green" /><p><strong>Shift scheduled</strong><small>9:00 AM – 5:30 PM · {workspaceSettings.graceMinutes}m grace</small></p></div>
                      <div><span className="activity-dot gray" /><p><strong>Signed in via {workspaceSettings.organizationName || "Sarthel"}</strong><small>{employeeBadge} · {user?.email || "Active session"}</small></p></div>
                    </div>
                  </article>
                )}
              </div>

              {isAdmin ? (
                <div className="overview-bottom-grid">
                  <article className="dashboard-card recent-directory-card">
                    <div className="card-heading">
                      <div>
                        <p>DIRECTORY SNAPSHOT</p>
                        <h2>Recent team members</h2>
                      </div>
                      <button
                        type="button"
                        className="inline-link-button"
                        onClick={() => onNavigate("/admin/employees")}
                      >
                        View all {employees.length} →
                      </button>
                    </div>
                    {employees.length === 0 ? (
                      <p className="roster-empty">
                        {isEmployeesLoading ? "Loading team members..." : "No employees added yet."}
                      </p>
                    ) : (
                      <div className="snapshot-grid">
                        {employees.slice(-4).reverse().map((employee) => (
                          <div key={employee.employeeId} className="snapshot-item">
                            <span className={`employee-avatar ${getAvatarTone(employee.name)}`}>
                              {getInitials(employee.name)}
                            </span>
                            <div className="snapshot-meta">
                              <strong>{employee.name}</strong>
                              <small>{employee.id} · {employee.designation || employee.department}</small>
                            </div>
                            <span className={employee.hasLogin ? "access-pill enabled" : "access-pill unset"}>
                              {employee.hasLogin ? "Login" : "No login"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>

                  <article className="dashboard-card recent-directory-card">
                    <div className="card-heading">
                      <div>
                        <p>CAMERA PUNCH FEED</p>
                        <h2>Latest attendance punches</h2>
                      </div>
                      <button
                        type="button"
                        className="inline-link-button"
                        onClick={() => onNavigate("/admin/attendance")}
                      >
                        All logs →
                      </button>
                    </div>
                    {attendanceRecords.length === 0 ? (
                      <p className="roster-empty">
                        {isAttendanceLoading ? "Loading punch feed..." : "No punches recorded yet."}
                      </p>
                    ) : (
                      <div className="punch-feed-list">
                        {attendanceRecords.slice(0, 4).map((record) => (
                          <div key={record.attendanceId} className="punch-feed-item">
                            <span className={`employee-avatar ${getAvatarTone(record.employeeName)}`}>
                              {getInitials(record.employeeName)}
                            </span>
                            <div className="snapshot-meta">
                              <strong>{record.employeeName} · {record.employeeCode}</strong>
                              <small>
                                In: {formatPunchTime(record.punchInTime)}
                                {record.punchOutTime ? ` · Out: ${formatPunchTime(record.punchOutTime)}` : " · Active"}
                              </small>
                            </div>
                            {record.punchInPhoto ? (
                              <button
                                type="button"
                                className="photo-log-chip"
                                onClick={() => setPreviewPhotoRecord(record)}
                              >
                                <img src={record.punchInPhoto} alt={record.employeeName} />
                                <span>Photo</span>
                              </button>
                            ) : (
                              <span className={`status-badge ${record.status === "Punched In" ? "active" : "inactive"}`}>
                                <i aria-hidden="true" />
                                {record.status}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                </div>
              ) : (
                <article className="dashboard-card recent-directory-card">
                  <div className="card-heading">
                    <div>
                      <p>EMPLOYEE PROFILE &amp; ACCESS</p>
                      <h2>My Workspace Details</h2>
                    </div>
                    <button
                      type="button"
                      className="inline-link-button"
                      onClick={() => onNavigate("/employee/attendance")}
                    >
                      Open Attendance →
                    </button>
                  </div>
                  <div className="policy-grid">
                    <div className="policy-item">
                      <span>Employee Name</span>
                      <strong>{employeeProfile?.name || displayName}</strong>
                    </div>
                    <div className="policy-item">
                      <span>Employee / Portal ID</span>
                      <strong className="mono-value">{employeeBadge}</strong>
                    </div>
                    <div className="policy-item">
                      <span>Work Email</span>
                      <strong>{employeeProfile?.email || user?.email || "—"}</strong>
                    </div>
                    <div className="policy-item">
                      <span>Department &amp; Role</span>
                      <strong>
                        {employeeProfile
                          ? `${employeeProfile.department || "General"} · ${employeeProfile.designation || "Employee"}`
                          : "Employee Workspace"}
                      </strong>
                    </div>
                    <div className="policy-item">
                      <span>Joining Date</span>
                      <strong>
                        {employeeProfile?.joiningDate
                          ? formatPunchDate(`${employeeProfile.joiningDate}T00:00:00`)
                          : user?.createdAt
                            ? formatPunchDate(user.createdAt)
                            : "—"}
                      </strong>
                    </div>
                    <div className="policy-item">
                      <span>Punch Verification</span>
                      <strong>Camera Selfie + Timestamp Sync</strong>
                    </div>
                  </div>
                </article>
              )}
            </section>
          )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>

      {isPunchCameraOpen && (
        <CameraPunchModal
          employeeName={displayName}
          employeeBadge={employeeBadge}
          isSubmitting={isPunchSubmitting}
          submitError={punchSubmitError}
          onClose={() => setIsPunchCameraOpen(false)}
          onConfirmPunchIn={handleConfirmPunchIn}
        />
      )}

      {previewPhotoRecord && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewPhotoRecord(null);
          }}
        >
          <section className="employee-modal photo-lightbox-modal" role="dialog" aria-modal="true" aria-labelledby="photo-lightbox-title">
            <div className="modal-header">
              <div>
                <p>PUNCH-IN VERIFICATION PHOTO</p>
                <h2 id="photo-lightbox-title">{previewPhotoRecord.employeeName}</h2>
              </div>
              <button
                type="button"
                className="modal-close"
                aria-label="Close photo preview"
                onClick={() => setPreviewPhotoRecord(null)}
              >
                ×
              </button>
            </div>
            <div className="photo-lightbox-body">
              <img src={previewPhotoRecord.punchInPhoto} alt={`${previewPhotoRecord.employeeName} punch-in`} />
              <div className="photo-lightbox-meta">
                <span><strong>{previewPhotoRecord.employeeCode}</strong></span>
                <span>Punched in: {formatPunchDate(previewPhotoRecord.punchInTime)} at {formatPunchTime(previewPhotoRecord.punchInTime)}</span>
                {previewPhotoRecord.punchInNotes && <span>Note: {previewPhotoRecord.punchInNotes}</span>}
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
