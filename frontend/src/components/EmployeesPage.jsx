import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createEmployee, deleteEmployee, toDateInputValue, updateEmployee } from "../api/employeeApi";
import { getAvatarTone, getInitials } from "../utils/avatar";
import AnimatedNumber from "./AnimatedNumber";
import GlassSelect from "./GlassSelect";

function getTodayDateString() {
  return toDateInputValue(new Date());
}

const EMPTY_EMPLOYEE = {
  name: "",
  email: "",
  department: "",
  designation: "",
  joiningDate: "",
  status: "Active",
  password: "",
};

const SKELETON_ROWS = [0, 1, 2, 3];

export default function EmployeesPage({
  employees,
  isLoading,
  loadError,
  onReload,
  onEmployeesChange,
  initialDepartmentFilter = "All Departments",
}) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState(initialDepartmentFilter || "All Departments");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState("table");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [pendingDeleteEmployee, setPendingDeleteEmployee] = useState(null);
  const [form, setForm] = useState(EMPTY_EMPLOYEE);
  const [formErrors, setFormErrors] = useState({});
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (isModalOpen && !isSaving) {
        setIsModalOpen(false);
        setEditingEmployee(null);
        setFormErrors({});
        setShowEmployeePassword(false);
        setSubmitError("");
      } else if (viewingEmployee) {
        setViewingEmployee(null);
      } else if (pendingDeleteEmployee && !isDeleting) {
        setDeleteError("");
        setPendingDeleteEmployee(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDeleting, isModalOpen, isSaving, pendingDeleteEmployee, viewingEmployee]);

  const departments = [...new Set(employees.map((employee) => employee.department).filter(Boolean))];
  const activeCount = employees.filter((employee) => employee.isActive).length;
  const loginCount = employees.filter((employee) => employee.hasLogin).length;

  const filteredEmployees = employees
    .filter((employee) => {
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        employee.name.toLowerCase().includes(query) ||
        employee.email.toLowerCase().includes(query) ||
        employee.department.toLowerCase().includes(query) ||
        employee.designation.toLowerCase().includes(query) ||
        employee.id.toLowerCase().includes(query) ||
        String(employee.employeeId).includes(query);
      const matchesDepartment =
        departmentFilter === "All Departments" || employee.department === departmentFilter;
      const matchesStatus =
        statusFilter === "All Statuses" || employee.status === statusFilter;
      return matchesSearch && matchesDepartment && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === "name-asc") return a.name.localeCompare(b.name);
      if (sortBy === "department") return a.department.localeCompare(b.department);
      if (sortBy === "id-asc") return a.employeeId - b.employeeId;
      return b.employeeId - a.employeeId;
    });

  const formatJoinDate = (value) => {
    if (!value) return "—";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const openEditEmployee = (employee) => {
    setEditingEmployee(employee);
    setForm({
      name: employee.name,
      email: employee.email,
      department: employee.department,
      designation: employee.designation,
      joiningDate: employee.joiningDate ?? getTodayDateString(),
      status: employee.status,
      password: "",
    });
    setFormErrors({});
    setShowEmployeePassword(false);
    setSubmitError("");
    setNotice("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingEmployee(null);
    setFormErrors({});
    setShowEmployeePassword(false);
    setSubmitError("");
  };

  const validateEmployee = () => {
    const errors = {};
    if (!form.name.trim()) errors.name = "Employee name is required.";
    const trimmedEmail = form.email.trim().toLowerCase();
    const isUnchangedEmail =
      editingEmployee &&
      editingEmployee.email.trim().toLowerCase() === trimmedEmail;
    if (!form.email.trim()) {
      errors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errors.email = "Enter a valid email address.";
    } else if (
      !isUnchangedEmail &&
      employees.some(
        (employee) =>
          employee.email.toLowerCase() === trimmedEmail &&
          employee.employeeId !== editingEmployee?.employeeId,
      )
    ) {
      errors.email = "This email address is already in use.";
    }
    if (!form.department.trim()) errors.department = "Department is required.";
    if (!form.designation.trim()) errors.designation = "Designation is required.";
    if (!form.joiningDate) errors.joiningDate = "Joining date is required.";
    if (!editingEmployee) {
      if (!form.password) {
        errors.password = "Login password is required.";
      } else if (!form.password.trim() || form.password.length < 6) {
        errors.password = "Password must be at least 6 characters.";
      }
    } else if (form.password && (!form.password.trim() || form.password.length < 6)) {
      errors.password = "Password must be at least 6 characters.";
    }
    return errors;
  };

  const handleEmployeeSubmit = async (event) => {
    event.preventDefault();
    const errors = validateEmployee();
    setFormErrors(errors);
    setSubmitError("");
    if (Object.keys(errors).length > 0) return;

    const passwordProvided = Boolean(form.password);
    setIsSaving(true);
    try {
      if (editingEmployee) {
        const updated = await updateEmployee(editingEmployee.employeeId, form);
        onEmployeesChange((current) =>
          current.map((employee) =>
            employee.employeeId === updated.employeeId ? updated : employee,
          ),
        );
        setNotice(
          passwordProvided
            ? `${updated.name} was updated and their login password was saved (${updated.id}).`
            : `${updated.name} was updated successfully.`,
        );
      } else {
        const created = await createEmployee(form);
        onEmployeesChange((current) => [...current, created]);
        setNotice(
          created.hasLogin
            ? `${created.name} was added (${created.id}). They can sign in with ${created.id} or ${created.email}.`
            : `${created.name} was added successfully (${created.id}).`,
        );
      }
      setIsModalOpen(false);
      setEditingEmployee(null);
      setFormErrors({});
      setShowEmployeePassword(false);
    } catch (error) {
      setSubmitError(error.message || "Unable to save employee. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = (employee) => {
    setDeleteError("");
    setPendingDeleteEmployee(employee);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteEmployee) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteEmployee(pendingDeleteEmployee.employeeId);
      onEmployeesChange((current) =>
        current.filter((item) => item.employeeId !== pendingDeleteEmployee.employeeId),
      );
      setNotice(`${pendingDeleteEmployee.name} was deleted.`);
      setPendingDeleteEmployee(null);
    } catch (error) {
      setDeleteError(error.message || "Unable to delete employee. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const closeDeleteDialog = () => {
    if (isDeleting) return;
    setDeleteError("");
    setPendingDeleteEmployee(null);
  };

  const openEmployeeDetails = (employee) => {
    setViewingEmployee(employee);
  };

  const closeEmployeeDetails = () => setViewingEmployee(null);

  const startEditingFromDetails = () => {
    if (!viewingEmployee) return;
    const employee = viewingEmployee;
    closeEmployeeDetails();
    openEditEmployee(employee);
  };

  const countLabel = employees.length === 1 ? "employee" : "employees";
  const hasFilters = Boolean(
    search || departmentFilter !== "All Departments" || statusFilter !== "All Statuses",
  );

  const openAddEmployee = () => {
    setEditingEmployee(null);
    setForm({ ...EMPTY_EMPLOYEE, joiningDate: getTodayDateString() });
    setFormErrors({});
    setShowEmployeePassword(false);
    setSubmitError("");
    setNotice("");
    setIsModalOpen(true);
  };

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((current) => ({ ...current, [field]: "" }));
    }
    if (submitError) {
      setSubmitError("");
    }
  };

  return (
    <section className="employee-page view-enter">
      <div className="employee-title-row">
        <div>
          <p className="dashboard-kicker">EMPLOYEE DIRECTORY</p>
          <div className="employee-heading-line">
            <h1>Employees</h1>
            <span className="employee-total">
              {isLoading ? "Syncing..." : `${employees.length} ${countLabel}`}
            </span>
          </div>
          <p className="employee-subtitle">
            Manage employee profiles, login credentials, departments, and account status.
          </p>
        </div>
        <div className="employee-header-actions">
          <button
            type="button"
            className="refresh-employee-button"
            onClick={onReload}
            disabled={isLoading}
            aria-label="Refresh employees from server"
          >
            <svg
              viewBox="0 0 20 20"
              className={isLoading ? "spin-icon" : undefined}
              aria-hidden="true"
            >
              <path d="M16 10a6 6 0 1 1-1.7-4.2M16 3.5V7h-3.5" />
            </svg>
            <span>Refresh</span>
          </button>
          <button type="button" className="add-employee-button" onClick={openAddEmployee}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
            <span>Add Employee</span>
          </button>
        </div>
      </div>

      <div className="directory-strip" aria-label="Directory summary">
        <div className="strip-stat">
          <span>Directory</span>
          <strong>{isLoading ? "—" : <AnimatedNumber value={employees.length} />}</strong>
        </div>
        <div className="strip-stat">
          <span>Active</span>
          <strong className="text-emerald">{isLoading ? "—" : <AnimatedNumber value={activeCount} />}</strong>
        </div>
        <div className="strip-stat">
          <span>Portal login enabled</span>
          <strong className="text-blue">{isLoading ? "—" : <AnimatedNumber value={loginCount} />}</strong>
        </div>
        <div className="strip-stat">
          <span>Departments</span>
          <strong>{isLoading ? "—" : <AnimatedNumber value={departments.length} />}</strong>
        </div>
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
      {loadError && (
        <div className="employee-error-banner" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={onReload} disabled={isLoading}>Retry</button>
        </div>
      )}

      <div className="employee-toolbar">
        <div className="employee-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6" />
            <path d="m16 16 4 4" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email, department, or EMP ID"
            aria-label="Search employees by name, email, department, or employee ID"
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => setSearch("")}
            >
              ×
            </button>
          )}
        </div>
        <div className="employee-filters">
          <div className="status-chips" role="group" aria-label="Filter by status">
            {["All Statuses", "Active", "Inactive"].map((statusOption) => (
              <button
                key={statusOption}
                type="button"
                className={statusFilter === statusOption ? "status-chip active" : "status-chip"}
                onClick={() => setStatusFilter(statusOption)}
              >
                {statusOption === "All Statuses" ? "All" : statusOption}
              </button>
            ))}
          </div>
          <GlassSelect
            ariaLabel="Filter by department"
            value={departmentFilter}
            onChange={setDepartmentFilter}
            options={["All Departments", ...departments]}
          />
          <GlassSelect
            ariaLabel="Sort employees"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: "newest", label: "Newest first" },
              { value: "id-asc", label: "ID (Lowest)" },
              { value: "name-asc", label: "Name (A–Z)" },
              { value: "department", label: "Department" },
            ]}
          />
          <div className="view-toggle" role="group" aria-label="Directory layout">
            <button
              type="button"
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              className={viewMode === "table" ? "view-toggle-btn active" : "view-toggle-btn"}
              onClick={() => setViewMode("table")}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
            </button>
            <button
              type="button"
              aria-label="Card grid view"
              aria-pressed={viewMode === "grid"}
              className={viewMode === "grid" ? "view-toggle-btn active" : "view-toggle-btn"}
              onClick={() => setViewMode("grid")}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="6" height="6" rx="1.2" /><rect x="11" y="3" width="6" height="6" rx="1.2" /><rect x="3" y="11" width="6" height="6" rx="1.2" /><rect x="11" y="11" width="6" height="6" rx="1.2" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div className="employee-table-card">
        <div className="employee-table-meta">
          <span>
            {isLoading
              ? "Loading employees from backend API..."
              : `Showing ${filteredEmployees.length} of ${employees.length} ${countLabel}`}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setDepartmentFilter("All Departments");
                setStatusFilter("All Statuses");
              }}
            >
              Clear all filters
            </button>
          )}
        </div>
        {viewMode === "table" ? (
        <div className="employee-table-wrap">
          <table className="employee-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Employee</th>
                <th>Email</th>
                <th>Department</th>
                <th>Joined</th>
                <th>Portal Access</th>
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && SKELETON_ROWS.map((row) => (
                <tr key={row} className="skeleton-row" aria-hidden="true">
                  <td><span className="skeleton-pill w-sm" /></td>
                  <td>
                    <div className="employee-person">
                      <span className="skeleton-circle" />
                      <div className="skeleton-stack">
                        <span className="skeleton-pill w-md" />
                        <span className="skeleton-pill w-xs" />
                      </div>
                    </div>
                  </td>
                  <td><span className="skeleton-pill w-lg" /></td>
                  <td><span className="skeleton-pill w-sm" /></td>
                  <td><span className="skeleton-pill w-xs" /></td>
                  <td><span className="skeleton-pill w-sm" /></td>
                  <td><span className="skeleton-pill w-xs" /></td>
                  <td><span className="skeleton-pill w-sm" /></td>
                </tr>
              ))}

              {!isLoading && filteredEmployees.map((employee) => (
                <tr key={employee.employeeId}>
                  <td><span className="employee-id">{employee.id}</span></td>
                  <td>
                    <div className="employee-person">
                      <span className={`employee-avatar ${getAvatarTone(employee.name)}`}>
                        {getInitials(employee.name)}
                      </span>
                      <div className="employee-person-meta">
                        <strong>{employee.name}</strong>
                        <small>{employee.designation || "Team member"}</small>
                      </div>
                    </div>
                  </td>
                  <td className="employee-email-cell">{employee.email}</td>
                  <td>
                    <span className="department-pill">
                      {employee.department || "General"}
                    </span>
                  </td>
                  <td className="employee-email-cell">{formatJoinDate(employee.joiningDate)}</td>
                  <td>
                    <span className={employee.hasLogin ? "access-pill enabled" : "access-pill unset"}>
                      {employee.hasLogin ? "Login enabled" : "Not set"}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge ${employee.status.toLowerCase().replace(" ", "-")}`}>
                      <i aria-hidden="true" />
                      {employee.status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button type="button" title="View profile" aria-label={`View ${employee.name}`} onClick={() => openEmployeeDetails(employee)}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z" /><circle cx="10" cy="10" r="2" /></svg>
                      </button>
                      <button type="button" title="Edit employee" aria-label={`Edit ${employee.name}`} onClick={() => openEditEmployee(employee)}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 5.5 2 2M4 16l3.2-.7L15.7 6.8a1.4 1.4 0 0 0 0-2l-.5-.5a1.4 1.4 0 0 0-2 0L4.7 12.8 4 16Z" /></svg>
                      </button>
                      <button type="button" title="Delete employee" className="delete-action" aria-label={`Delete ${employee.name}`} onClick={() => handleDelete(employee)}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 3h4l1 3H7l1-3ZM6 6l1 10h6l1-10M9 9v4M11 9v4" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        ) : (
        <div className="employee-card-grid">
          {isLoading && SKELETON_ROWS.map((row) => (
            <article key={row} className="employee-profile-card skeleton-card" aria-hidden="true">
              <div className="profile-card-top">
                <span className="skeleton-pill w-sm" />
                <span className="skeleton-pill w-xs" />
              </div>
              <div className="profile-card-person">
                <span className="skeleton-circle" />
                <div className="skeleton-stack">
                  <span className="skeleton-pill w-md" />
                  <span className="skeleton-pill w-xs" />
                </div>
              </div>
              <span className="skeleton-pill w-lg" />
            </article>
          ))}
          {!isLoading && filteredEmployees.map((employee) => (
            <article key={employee.employeeId} className="employee-profile-card">
              <div className={`profile-card-cover ${getAvatarTone(employee.name)}`} aria-hidden="true" />
              <div className="profile-card-top">
                <span className="employee-id">{employee.id}</span>
                <span className={`status-badge ${employee.status.toLowerCase().replace(" ", "-")}`}>
                  <i aria-hidden="true" />
                  {employee.status}
                </span>
              </div>
              <div className="profile-card-person">
                <span className={`employee-avatar ${getAvatarTone(employee.name)}`}>
                  {getInitials(employee.name)}
                </span>
                <div>
                  <h3>{employee.name}</h3>
                  <p>{employee.designation || "Team member"}</p>
                </div>
              </div>
              <div className="profile-card-meta">
                <div><span>Department</span><strong>{employee.department || "General"}</strong></div>
                <div><span>Email</span><strong>{employee.email}</strong></div>
                <div><span>Joined</span><strong>{formatJoinDate(employee.joiningDate)}</strong></div>
              </div>
              <div className="profile-card-footer">
                <span className={employee.hasLogin ? "access-pill enabled" : "access-pill unset"}>
                  {employee.hasLogin ? "Login enabled" : "No password"}
                </span>
                <div className="row-actions">
                  <button type="button" title="View profile" aria-label={`View ${employee.name}`} onClick={() => openEmployeeDetails(employee)}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z" /><circle cx="10" cy="10" r="2" /></svg>
                  </button>
                  <button type="button" title="Edit employee" aria-label={`Edit ${employee.name}`} onClick={() => openEditEmployee(employee)}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 5.5 2 2M4 16l3.2-.7L15.7 6.8a1.4 1.4 0 0 0 0-2l-.5-.5a1.4 1.4 0 0 0-2 0L4.7 12.8 4 16Z" /></svg>
                  </button>
                  <button type="button" title="Delete employee" className="delete-action" aria-label={`Delete ${employee.name}`} onClick={() => handleDelete(employee)}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 3h4l1 3H7l1-3ZM6 6l1 10h6l1-10M9 9v4M11 9v4" /></svg>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        )}
        <div>
          {!isLoading && filteredEmployees.length === 0 && (
            <div className="empty-employees">
              <div className="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              </div>
              <strong>No employees found</strong>
              <span>
                {loadError
                  ? "Unable to load employees from the backend API."
                  : hasFilters
                    ? "Try clearing your search or filters."
                    : "Add your first employee to populate the directory."}
              </span>
              {!loadError && (
                hasFilters ? (
                  <button
                    type="button"
                    className="empty-action-button"
                    onClick={() => {
                      setSearch("");
                      setDepartmentFilter("All Departments");
                      setStatusFilter("All Statuses");
                    }}
                  >
                    Clear filters
                  </button>
                ) : (
                  <button type="button" className="empty-action-button" onClick={openAddEmployee}>
                    Add Employee
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="modal-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <motion.section
              className="employee-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="employee-modal-title"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
            <div className="modal-header">
              <div>
                <p>{editingEmployee ? "UPDATE PROFILE" : "NEW TEAM MEMBER"}</p>
                <h2 id="employee-modal-title">{editingEmployee ? "Edit Employee" : "Add Employee"}</h2>
              </div>
              <button type="button" className="modal-close" aria-label="Close employee form" onClick={closeModal} disabled={isSaving}>×</button>
            </div>
            <form onSubmit={handleEmployeeSubmit} noValidate>
              {submitError && (
                <div className="employee-modal-error" role="alert">
                  {submitError}
                </div>
              )}
              <div className="employee-form-grid">
                {editingEmployee && (
                  <div className="employee-form-field employee-form-full">
                    <label htmlFor="employee-id">Employee ID</label>
                    <input id="employee-id" value={`${editingEmployee.id} (ID #${editingEmployee.employeeId})`} disabled readOnly />
                  </div>
                )}
                <div className="employee-form-field">
                  <label htmlFor="employee-name">Full name</label>
                  <input id="employee-name" value={form.name} onChange={(event) => updateForm("name", event.target.value)} placeholder="Enter full name" aria-invalid={Boolean(formErrors.name)} />
                  {formErrors.name && <span className="employee-field-error">{formErrors.name}</span>}
                </div>
                <div className="employee-form-field">
                  <label htmlFor="employee-email">Email address</label>
                  <input id="employee-email" type="email" value={form.email} onChange={(event) => updateForm("email", event.target.value)} placeholder="name@sarthel.com" aria-invalid={Boolean(formErrors.email)} />
                  {formErrors.email && <span className="employee-field-error">{formErrors.email}</span>}
                </div>
                <div className="employee-form-field">
                  <label htmlFor="employee-department">Department</label>
                  <input id="employee-department" value={form.department} onChange={(event) => updateForm("department", event.target.value)} placeholder="e.g. Engineering" aria-invalid={Boolean(formErrors.department)} />
                  {formErrors.department && <span className="employee-field-error">{formErrors.department}</span>}
                </div>
                <div className="employee-form-field">
                  <label htmlFor="employee-designation">Designation</label>
                  <input id="employee-designation" value={form.designation} onChange={(event) => updateForm("designation", event.target.value)} placeholder="e.g. Software Engineer" aria-invalid={Boolean(formErrors.designation)} />
                  {formErrors.designation && <span className="employee-field-error">{formErrors.designation}</span>}
                </div>
                <div className="employee-form-field">
                  <label htmlFor="employee-joining-date">Joining date</label>
                  <input id="employee-joining-date" type="date" value={form.joiningDate} onChange={(event) => updateForm("joiningDate", event.target.value)} aria-invalid={Boolean(formErrors.joiningDate)} />
                  {formErrors.joiningDate && <span className="employee-field-error">{formErrors.joiningDate}</span>}
                </div>
                <div className="employee-form-field">
                  <label htmlFor="employee-status">Status</label>
                  <select id="employee-status" value={form.status} onChange={(event) => updateForm("status", event.target.value)}>
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </div>
                <div className="employee-form-field employee-form-full">
                  <label htmlFor="employee-password">
                    {editingEmployee ? "New login password (optional)" : "Login password"}
                  </label>
                  <div className="employee-password-shell">
                    <input
                      id="employee-password"
                      type={showEmployeePassword ? "text" : "password"}
                      value={form.password}
                      onChange={(event) => updateForm("password", event.target.value)}
                      placeholder={
                        editingEmployee
                          ? editingEmployee.hasLogin
                            ? "Leave blank to keep current password"
                            : "Set a password to enable login"
                          : "Minimum 6 characters"
                      }
                      autoComplete="new-password"
                      aria-invalid={Boolean(formErrors.password)}
                    />
                    <button
                      type="button"
                      className="show-button"
                      onClick={() => setShowEmployeePassword((visible) => !visible)}
                      aria-label={showEmployeePassword ? "Hide password" : "Show password"}
                      aria-pressed={showEmployeePassword}
                    >
                      {showEmployeePassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {formErrors.password ? (
                    <span className="employee-field-error">{formErrors.password}</span>
                  ) : (
                    <span className="employee-field-hint">
                      {editingEmployee
                        ? editingEmployee.hasLogin
                          ? `Login enabled for ${editingEmployee.id} or ${editingEmployee.email}.`
                          : "No login password set yet. Enter one to allow this employee to sign in."
                        : "The employee can sign in using their Email or assigned Employee ID (EMP-xxx) and this password."}
                    </span>
                  )}
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="modal-cancel" onClick={closeModal} disabled={isSaving}>Cancel</button>
                <button type="submit" className="modal-submit" disabled={isSaving}>
                  {isSaving ? "Saving..." : editingEmployee ? "Save Changes" : "Add Employee"}
                </button>
              </div>
            </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingEmployee && (
          <motion.div
            className="modal-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeEmployeeDetails();
            }}
          >
            <motion.section
              className="employee-modal employee-details-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="employee-details-title"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
            <div className="modal-header">
              <div>
                <p>EMPLOYEE PROFILE</p>
                <h2 id="employee-details-title">Employee details</h2>
              </div>
              <button type="button" className="modal-close" aria-label="Close employee details" onClick={closeEmployeeDetails}>×</button>
            </div>
            <div className="employee-details-content">
              <div className={`details-cover-banner ${getAvatarTone(viewingEmployee.name)}`} aria-hidden="true" />
              <div className="details-person">
                <span className={`employee-avatar ${getAvatarTone(viewingEmployee.name)}`}>
                  {getInitials(viewingEmployee.name)}
                </span>
                <div>
                  <h3>{viewingEmployee.name}</h3>
                  <span>{viewingEmployee.designation} · {viewingEmployee.department}</span>
                </div>
                <span className={`status-badge ${viewingEmployee.status.toLowerCase().replace(" ", "-")}`}>
                  <i aria-hidden="true" />
                  {viewingEmployee.status}
                </span>
              </div>
              <dl className="employee-details-grid">
                <div><dt>Employee ID</dt><dd className="mono-value">{viewingEmployee.id} (#{viewingEmployee.employeeId})</dd></div>
                <div><dt>Email</dt><dd>{viewingEmployee.email}</dd></div>
                <div><dt>Department</dt><dd>{viewingEmployee.department}</dd></div>
                <div><dt>Designation</dt><dd>{viewingEmployee.designation}</dd></div>
                <div><dt>Joining date</dt><dd>{viewingEmployee.joiningDate ? new Date(`${viewingEmployee.joiningDate}T00:00:00`).toLocaleDateString() : "Not provided"}</dd></div>
                <div><dt>Portal login</dt><dd>{viewingEmployee.hasLogin ? `Enabled (${viewingEmployee.id} or ${viewingEmployee.email})` : "Not set"}</dd></div>
              </dl>
              <div className="modal-actions">
                <button type="button" className="modal-cancel" onClick={closeEmployeeDetails}>Close</button>
                <button type="button" className="modal-submit" onClick={startEditingFromDetails}>Edit Employee</button>
              </div>
            </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingDeleteEmployee && (
          <motion.div
            className="modal-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeDeleteDialog();
            }}
          >
            <motion.section
              className="employee-modal delete-confirm-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-employee-title"
              aria-describedby="delete-employee-description"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
            <div className="modal-header">
              <div>
                <p className="danger-kicker">CONFIRM REMOVAL</p>
                <h2 id="delete-employee-title">Delete employee?</h2>
              </div>
              <button type="button" className="modal-close" aria-label="Cancel delete" onClick={closeDeleteDialog} disabled={isDeleting}>×</button>
            </div>
            <div className="delete-confirm-content">
              {deleteError && (
                <div className="employee-modal-error" role="alert">
                  {deleteError}
                </div>
              )}
              <p id="delete-employee-description">
                This will permanently remove <strong>{pendingDeleteEmployee.name}</strong> ({pendingDeleteEmployee.id}) and revoke any linked login account.
              </p>
              <div className="modal-actions">
                <button type="button" className="modal-cancel" onClick={closeDeleteDialog} disabled={isDeleting}>Cancel</button>
                <button type="button" className="delete-confirm-button" onClick={confirmDelete} disabled={isDeleting}>
                  {isDeleting ? "Deleting..." : "Delete Employee"}
                </button>
              </div>
            </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
