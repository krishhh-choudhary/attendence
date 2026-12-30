import { useState } from "react";
import { formatDurationMinutes, formatPunchDate, formatPunchTime } from "../api/attendanceApi";
import AnimatedNumber from "./AnimatedNumber";
import { AttendanceAnalyticsChart } from "./AnalyticsCharts";
import GlassSelect from "./GlassSelect";

function escapeCsvCell(value) {
  const str = String(value ?? "").replace(/"/g, '""');
  return `"${str}"`;
}

function downloadCsvFile(filename, headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ReportsPage({
  isAdmin,
  employees = [],
  attendanceRecords = [],
  isLoading,
}) {
  const [statusFilter, setStatusFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [exportMessage, setExportMessage] = useState("");

  const empDeptMap = new Map(
    employees.map((e) => [Number(e.employeeId), e.department || "General"]),
  );

  const departments = Array.from(
    new Set(employees.map((e) => e.department).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const filteredRecords = attendanceRecords.filter((rec) => {
    const matchesStatus = statusFilter === "All" || rec.status === statusFilter;
    const dept = empDeptMap.get(Number(rec.employeeId)) || "General";
    const matchesDept =
      !isAdmin || departmentFilter === "All Departments" || dept === departmentFilter;
    return matchesStatus && matchesDept;
  });

  const completed = filteredRecords.filter((r) => typeof r.totalMinutes === "number");
  const totalMinutes = completed.reduce((sum, r) => sum + Number(r.totalMinutes || 0), 0);
  const avgMinutes = completed.length > 0 ? Math.round(totalMinutes / completed.length) : 0;
  const verifiedCount = filteredRecords.filter((r) => Boolean(r.punchInPhoto)).length;
  const verificationRate =
    filteredRecords.length > 0 ? Math.round((verifiedCount / filteredRecords.length) * 100) : 0;

  const handleExportAttendanceCsv = () => {
    const headers = [
      "Attendance ID",
      "Employee Name",
      "Employee Code",
      "Date",
      "Punch In",
      "Punch Out",
      "Duration",
      "Status",
      "Notes",
    ];
    const rows = filteredRecords.map((rec) => [
      rec.attendanceId,
      rec.employeeName || "—",
      rec.employeeCode || "—",
      formatPunchDate(rec.punchInTime),
      formatPunchTime(rec.punchInTime),
      formatPunchTime(rec.punchOutTime),
      formatDurationMinutes(rec.totalMinutes),
      rec.status || "—",
      rec.punchInNotes || rec.punchOutNotes || "",
    ]);
    downloadCsvFile("sarthel-attendance-report.csv", headers, rows);
    setExportMessage(`Exported ${rows.length} attendance record(s) to CSV.`);
  };

  const handleExportEmployeesCsv = () => {
    const headers = [
      "Employee Code",
      "Full Name",
      "Email",
      "Department",
      "Designation",
      "Joining Date",
      "Status",
      "Portal Access",
    ];
    const rows = employees.map((emp) => [
      emp.id,
      emp.name,
      emp.email,
      emp.department,
      emp.designation,
      emp.joiningDate,
      emp.status,
      emp.hasLogin ? "Enabled" : "Not set",
    ]);
    downloadCsvFile("sarthel-workforce-directory.csv", headers, rows);
    setExportMessage(`Exported ${rows.length} employee profile(s) to CSV.`);
  };

  return (
    <section className="workspace-section">
      <div className="dashboard-title">
        <div>
          <p>ANALYTICS &amp; EXPORTS</p>
          <h1>Reports and Analytics</h1>
        </div>
        <div className="employee-header-actions">
          <button
            type="button"
            className="refresh-employee-button"
            onClick={handleExportAttendanceCsv}
            disabled={isLoading}
          >
            <span>Export Attendance CSV</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              className="add-employee-button"
              onClick={handleExportEmployeesCsv}
              disabled={isLoading}
            >
              <span>Export Workforce CSV</span>
            </button>
          )}
        </div>
      </div>

      {exportMessage && (
        <div className="employee-notice" role="status" aria-live="polite">
          <div className="banner-lead">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><path d="m7 10 2 2 4-4" /></svg>
            <span>{exportMessage}</span>
          </div>
          <button type="button" aria-label="Dismiss notification" onClick={() => setExportMessage("")}>×</button>
        </div>
      )}

      <div className="directory-strip" aria-label="Report summary">
        <div className="strip-stat glass-surface">
          <span>Records analyzed</span>
          <strong>{isLoading ? "—" : <AnimatedNumber value={filteredRecords.length} />}</strong>
        </div>
        <div className="strip-stat glass-surface">
          <span>Total logged hours</span>
          <strong>{isLoading ? "—" : formatDurationMinutes(totalMinutes)}</strong>
        </div>
        <div className="strip-stat glass-surface">
          <span>Avg shift length</span>
          <strong>{isLoading ? "—" : formatDurationMinutes(avgMinutes)}</strong>
        </div>
        <div className="strip-stat glass-surface">
          <span>Camera verification</span>
          <strong className="text-emerald">
            {isLoading ? "—" : <AnimatedNumber value={verificationRate} suffix="%" />}
          </strong>
        </div>
      </div>

      <div className="employee-toolbar glass-surface">
        <div className="status-chips" role="group" aria-label="Filter report status">
          {["All", "Punched In", "Completed"].map((item) => (
            <button
              key={item}
              type="button"
              className={statusFilter === item ? "status-chip active" : "status-chip"}
              onClick={() => setStatusFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        {isAdmin && (
          <div className="employee-filters">
            <GlassSelect
              ariaLabel="Filter report by department"
              value={departmentFilter}
              onChange={setDepartmentFilter}
              options={["All Departments", ...departments]}
            />
          </div>
        )}
      </div>

      <article className="dashboard-card glass-surface">
        <div className="card-heading">
          <div>
            <p>ATTENDANCE TELEMETRY</p>
            <h2>Attendance &amp; Verification Trends</h2>
          </div>
          <span>7-day performance overview</span>
        </div>
        <AttendanceAnalyticsChart
          attendanceRecords={filteredRecords}
          teamSize={isAdmin ? Math.max(1, employees.length) : 1}
        />
      </article>

      <article className="dashboard-card glass-surface attendance-history-card">
        <div className="card-heading">
          <div>
            <p>DETAILED LEDGER</p>
            <h2>Filtered Shift Summary</h2>
          </div>
          <span>{filteredRecords.length} matching records</span>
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
                <th>Verification</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.slice(0, 12).map((rec) => (
                <tr key={rec.attendanceId}>
                  {isAdmin && (
                    <td>
                      <div className="employee-person-meta">
                        <strong>{rec.employeeName}</strong>
                        <small>{rec.employeeCode}</small>
                      </div>
                    </td>
                  )}
                  <td>{formatPunchDate(rec.punchInTime)}</td>
                  <td className="mono-value">{formatPunchTime(rec.punchInTime)}</td>
                  <td className="mono-value">{formatPunchTime(rec.punchOutTime)}</td>
                  <td className="mono-value">{formatDurationMinutes(rec.totalMinutes)}</td>
                  <td>
                    <span className={rec.punchInPhoto ? "access-pill enabled" : "access-pill unset"}>
                      {rec.punchInPhoto ? "Camera Verified" : "No photo"}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge ${rec.status === "Punched In" ? "active" : "inactive"}`}>
                      <i aria-hidden="true" />
                      {rec.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!isLoading && filteredRecords.length === 0 && (
            <div className="empty-employees">
              <strong>No records match the current filter</strong>
              <span>Adjust status or department filters to view report data.</span>
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
