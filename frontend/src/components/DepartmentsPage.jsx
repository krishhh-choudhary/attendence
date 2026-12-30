import { useState } from "react";
import { motion } from "framer-motion";
import { getAvatarTone, getInitials } from "../utils/avatar";
import AnimatedNumber from "./AnimatedNumber";

export default function DepartmentsPage({
  employees = [],
  attendanceRecords = [],
  isLoading,
  onSelectDepartmentForDirectory,
  onNavigate,
}) {
  const [search, setSearch] = useState("");

  const activePunchEmployeeIds = new Set(
    attendanceRecords
      .filter((r) => r.status === "Punched In" && r.employeeId)
      .map((r) => Number(r.employeeId)),
  );

  const groupedMap = new Map();
  for (const emp of employees) {
    const deptName = (emp.department || "Unassigned").trim() || "Unassigned";
    if (!groupedMap.has(deptName)) {
      groupedMap.set(deptName, []);
    }
    groupedMap.get(deptName).push(emp);
  }

  const departments = Array.from(groupedMap.entries())
    .map(([name, members]) => {
      const activeMembers = members.filter((m) => m.isActive).length;
      const loginEnabled = members.filter((m) => m.hasLogin).length;
      const punchedInNow = members.filter((m) => activePunchEmployeeIds.has(Number(m.employeeId))).length;
      const activePct = members.length > 0 ? Math.round((activeMembers / members.length) * 100) : 0;
      return {
        name,
        members,
        headcount: members.length,
        activeMembers,
        loginEnabled,
        punchedInNow,
        activePct,
      };
    })
    .sort((a, b) => b.headcount - a.headcount || a.name.localeCompare(b.name));

  const query = search.trim().toLowerCase();
  const filteredDepartments = departments.filter(
    (dept) =>
      !query ||
      dept.name.toLowerCase().includes(query) ||
      dept.members.some((m) => m.name.toLowerCase().includes(query)),
  );

  const largestDept = departments[0]?.name ?? "—";
  const totalHeadcount = employees.length;
  const totalActive = employees.filter((e) => e.isActive).length;

  return (
    <section className="workspace-section">
      <div className="dashboard-title">
        <div>
          <p>ORGANIZATIONAL STRUCTURE</p>
          <h1>Department Management</h1>
        </div>
        <div className="employee-header-actions">
          <button
            type="button"
            className="add-employee-button"
            onClick={() => onNavigate("/admin/employees")}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
            <span>Manage Team Members</span>
          </button>
        </div>
      </div>

      <div className="directory-strip" aria-label="Department summary">
        <div className="strip-stat glass-surface">
          <span>Active Departments</span>
          <strong>{isLoading ? "—" : <AnimatedNumber value={departments.length} />}</strong>
        </div>
        <div className="strip-stat glass-surface">
          <span>Total Headcount</span>
          <strong>{isLoading ? "—" : <AnimatedNumber value={totalHeadcount} />}</strong>
        </div>
        <div className="strip-stat glass-surface">
          <span>Active Workforce</span>
          <strong className="text-emerald">{isLoading ? "—" : <AnimatedNumber value={totalActive} />}</strong>
        </div>
        <div className="strip-stat glass-surface">
          <span>Largest Team</span>
          <strong>{isLoading ? "—" : largestDept}</strong>
        </div>
      </div>

      <div className="employee-toolbar glass-surface">
        <div className="employee-search">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="9" cy="9" r="6" />
            <path d="m14 14 3.5 3.5" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter departments or team members..."
            aria-label="Filter departments"
          />
          {search && (
            <button type="button" className="search-clear" onClick={() => setSearch("")}>
              Clear
            </button>
          )}
        </div>
        <span className="demo-badge">{filteredDepartments.length} department(s)</span>
      </div>

      {filteredDepartments.length === 0 ? (
        <div className="dashboard-card glass-surface empty-employees">
          <strong>{isLoading ? "Loading departments..." : "No matching departments"}</strong>
          <span>
            {isLoading
              ? "Syncing department structure from AttendanceDB."
              : "Assign departments when creating or editing employees in the Employee Directory."}
          </span>
        </div>
      ) : (
        <div className="department-cards-grid">
          {filteredDepartments.map((dept, index) => (
            <motion.article
              key={dept.name}
              className="dashboard-card glass-surface department-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.25) }}
              whileHover={{ y: -3 }}
            >
              <div className="department-card-head">
                <div>
                  <span className="department-pill">{dept.headcount} member{dept.headcount === 1 ? "" : "s"}</span>
                  <h3>{dept.name}</h3>
                </div>
                <span className={dept.punchedInNow > 0 ? "status-badge active" : "status-badge inactive"}>
                  <i aria-hidden="true" />
                  {dept.punchedInNow} punched in
                </span>
              </div>

              <div className="department-progress-block">
                <div className="department-row-label">
                  <span>Active readiness</span>
                  <strong>{dept.activePct}%</strong>
                </div>
                <div className="department-track">
                  <motion.i
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.6, delay: 0.1 }}
                    style={{ width: `${dept.activePct}%` }}
                  />
                </div>
              </div>

              <div className="department-meta-stats">
                <div>
                  <span>Active staff</span>
                  <strong>{dept.activeMembers} / {dept.headcount}</strong>
                </div>
                <div>
                  <span>Login enabled</span>
                  <strong>{dept.loginEnabled} portal accounts</strong>
                </div>
              </div>

              <div className="department-card-footer">
                <div className="avatar-stack" aria-label={`${dept.name} sample members`}>
                  {dept.members.slice(0, 4).map((member) => (
                    <span
                      key={member.employeeId}
                      title={`${member.name} (${member.id})`}
                      className={`employee-avatar ${getAvatarTone(member.name)}`}
                    >
                      {getInitials(member.name)}
                    </span>
                  ))}
                  {dept.members.length > 4 && (
                    <span className="avatar-overflow">+{dept.members.length - 4}</span>
                  )}
                </div>
                <button
                  type="button"
                  className="inline-link-button"
                  onClick={() => onSelectDepartmentForDirectory(dept.name)}
                >
                  Open Roster →
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </section>
  );
}
