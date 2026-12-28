import { useCallback, useEffect, useState } from "react";
import {
  createEmployee,
  deleteEmployee,
  getEmployees,
  toDateInputValue,
  updateEmployee,
} from "./api/employeeApi";
import "./App.css";

const DEMO_ACCOUNTS = {
  admin: {
    email: "choudhary345555@gmail.com",
    password: "krish@123",
  },
  employee: {
    email: "employee@attendly.com",
    password: "Employee@123",
  },
};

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
};

function EmployeesPage({
  employees,
  isLoading,
  loadError,
  onReload,
  onEmployeesChange,
}) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [pendingDeleteEmployee, setPendingDeleteEmployee] = useState(null);
  const [form, setForm] = useState(EMPTY_EMPLOYEE);
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const departments = [...new Set(employees.map((employee) => employee.department).filter(Boolean))];

  const filteredEmployees = employees.filter((employee) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      employee.name.toLowerCase().includes(query) ||
      employee.email.toLowerCase().includes(query) ||
      employee.id.toLowerCase().includes(query) ||
      String(employee.employeeId).includes(query);
    const matchesDepartment =
      departmentFilter === "All Departments" || employee.department === departmentFilter;
    const matchesStatus =
      statusFilter === "All Statuses" || employee.status === statusFilter;
    return matchesSearch && matchesDepartment && matchesStatus;
  });

  const openEditEmployee = (employee) => {
    setEditingEmployee(employee);
    setForm({
      name: employee.name,
      email: employee.email,
      department: employee.department,
      designation: employee.designation,
      joiningDate: employee.joiningDate ?? getTodayDateString(),
      status: employee.status,
    });
    setFormErrors({});
    setSubmitError("");
    setNotice("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingEmployee(null);
    setFormErrors({});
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
    return errors;
  };

  const handleEmployeeSubmit = async (event) => {
    event.preventDefault();
    const errors = validateEmployee();
    setFormErrors(errors);
    setSubmitError("");
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    try {
      if (editingEmployee) {
        const updated = await updateEmployee(editingEmployee.employeeId, form);
        onEmployeesChange((current) =>
          current.map((employee) =>
            employee.employeeId === updated.employeeId ? updated : employee,
          ),
        );
        setNotice(`${updated.name} was updated successfully.`);
      } else {
        const created = await createEmployee(form);
        onEmployeesChange((current) => [...current, created]);
        setNotice(`${created.name} was added successfully (${created.id}).`);
      }
      setIsModalOpen(false);
      setEditingEmployee(null);
      setFormErrors({});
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

  const openAddEmployee = () => {
    setEditingEmployee(null);
    setForm({ ...EMPTY_EMPLOYEE, joiningDate: getTodayDateString() });
    setFormErrors({});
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
    <section className="employee-page">
      <div className="employee-title-row">
        <div>
          <p className="dashboard-kicker">EMPLOYEE DIRECTORY</p>
          <h1>Employees</h1>
          <p className="employee-subtitle">
            Manage employee profiles, departments, and account status.
            <span className="employee-total">
              {isLoading ? "Loading..." : `${employees.length} ${countLabel}`}
            </span>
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
            Refresh
          </button>
          <button type="button" className="add-employee-button" onClick={openAddEmployee}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
            Add Employee
          </button>
        </div>
      </div>

      {notice && (
        <div className="employee-notice" role="status" aria-live="polite">
          {notice}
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
            placeholder="Search by name, email, or employee ID"
            aria-label="Search employees by name, email, or employee ID"
          />
        </div>
        <div className="employee-filters">
          <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} aria-label="Filter by department">
            <option>All Departments</option>
            {departments.map((department) => <option key={department}>{department}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option>All Statuses</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
        </div>
      </div>

      <div className="employee-table-card">
        <div className="employee-table-meta">
          <span>
            {isLoading
              ? "Loading employees from backend API..."
              : `Showing ${filteredEmployees.length} of ${employees.length} ${countLabel}`}
          </span>
          {(search || departmentFilter !== "All Departments" || statusFilter !== "All Statuses") && (
            <button type="button" onClick={() => { setSearch(""); setDepartmentFilter("All Departments"); setStatusFilter("All Statuses"); }}>
              Clear filters
            </button>
          )}
        </div>
        <div className="employee-table-wrap">
          <table className="employee-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {!isLoading && filteredEmployees.map((employee) => (
                <tr key={employee.employeeId}>
                  <td><span className="employee-id">{employee.id}</span></td>
                  <td>
                    <div className="employee-person">
                      <span className="employee-avatar">
                        {employee.name
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean)
                          .map((part) => part[0]?.toUpperCase())
                          .slice(0, 2)
                          .join("") || "?"}
                      </span>
                      <strong>{employee.name}</strong>
                    </div>
                  </td>
                  <td>{employee.email}</td>
                  <td>{employee.department}</td>
                  <td>{employee.designation}</td>
                  <td><span className={`status-badge ${employee.status.toLowerCase().replace(" ", "-")}`}>{employee.status}</span></td>
                  <td>
                    <div className="row-actions">
                      <button type="button" aria-label={`View ${employee.name}`} onClick={() => openEmployeeDetails(employee)}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z" /><circle cx="10" cy="10" r="2" /></svg>
                      </button>
                      <button type="button" aria-label={`Edit ${employee.name}`} onClick={() => openEditEmployee(employee)}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 5.5 2 2M4 16l3.2-.7L15.7 6.8a1.4 1.4 0 0 0 0-2l-.5-.5a1.4 1.4 0 0 0-2 0L4.7 12.8 4 16Z" /></svg>
                      </button>
                      <button type="button" className="delete-action" aria-label={`Delete ${employee.name}`} onClick={() => handleDelete(employee)}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 3h4l1 3H7l1-3ZM6 6l1 10h6l1-10M9 9v4M11 9v4" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {isLoading && (
            <div className="empty-employees">
              <strong>Loading employees...</strong>
              <span>Fetching records from Attendanceapi.</span>
            </div>
          )}
          {!isLoading && filteredEmployees.length === 0 && (
            <div className="empty-employees">
              <strong>No employees found</strong>
              <span>{loadError ? "Unable to load employees from the backend API." : "Try changing the search or filters, or add a new employee."}</span>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeModal();
        }}>
          <section className="employee-modal" role="dialog" aria-modal="true" aria-labelledby="employee-modal-title">
            <div className="modal-header">
              <div>
                <p>{editingEmployee ? "UPDATE PROFILE" : "NEW PROFILE"}</p>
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
                  <input id="employee-email" type="email" value={form.email} onChange={(event) => updateForm("email", event.target.value)} placeholder="name@attendly.com" aria-invalid={Boolean(formErrors.email)} />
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
              </div>
              <div className="modal-actions">
                <button type="button" className="modal-cancel" onClick={closeModal} disabled={isSaving}>Cancel</button>
                <button type="submit" className="modal-submit" disabled={isSaving}>
                  {isSaving ? "Saving..." : editingEmployee ? "Save Changes" : "Add Employee"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {viewingEmployee && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeEmployeeDetails();
        }}>
          <section className="employee-modal employee-details-modal" role="dialog" aria-modal="true" aria-labelledby="employee-details-title">
            <div className="modal-header">
              <div>
                <p>EMPLOYEE PROFILE</p>
                <h2 id="employee-details-title">Employee details</h2>
              </div>
              <button type="button" className="modal-close" aria-label="Close employee details" onClick={closeEmployeeDetails}>×</button>
            </div>
            <div className="employee-details-content">
              <div className="details-person">
                <span className="employee-avatar">
                  {viewingEmployee.name
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((part) => part[0]?.toUpperCase())
                    .slice(0, 2)
                    .join("") || "?"}
                </span>
                <div>
                  <h3>{viewingEmployee.name}</h3>
                  <span>{viewingEmployee.designation}</span>
                </div>
                <span className={`status-badge ${viewingEmployee.status.toLowerCase().replace(" ", "-")}`}>{viewingEmployee.status}</span>
              </div>
              <dl className="employee-details-grid">
                <div><dt>Employee ID</dt><dd>{viewingEmployee.id} (ID #{viewingEmployee.employeeId})</dd></div>
                <div><dt>Email</dt><dd>{viewingEmployee.email}</dd></div>
                <div><dt>Department</dt><dd>{viewingEmployee.department}</dd></div>
                <div><dt>Designation</dt><dd>{viewingEmployee.designation}</dd></div>
                <div><dt>Joining date</dt><dd>{viewingEmployee.joiningDate ? new Date(`${viewingEmployee.joiningDate}T00:00:00`).toLocaleDateString() : "Not provided"}</dd></div>
                <div><dt>Status</dt><dd>{viewingEmployee.status}</dd></div>
              </dl>
              <div className="modal-actions">
                <button type="button" className="modal-cancel" onClick={closeEmployeeDetails}>Close</button>
                <button type="button" className="modal-submit" onClick={startEditingFromDetails}>Edit Employee</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {pendingDeleteEmployee && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDeleteDialog();
        }}>
          <section className="employee-modal delete-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-employee-title" aria-describedby="delete-employee-description">
            <div className="modal-header">
              <div>
                <p>CONFIRM ACTION</p>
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
                This will remove <strong>{pendingDeleteEmployee.name}</strong> ({pendingDeleteEmployee.id}) from the employee directory. This action cannot be undone.
              </p>
              <div className="modal-actions">
                <button type="button" className="modal-cancel" onClick={closeDeleteDialog} disabled={isDeleting}>Cancel</button>
                <button type="button" className="delete-confirm-button" onClick={confirmDelete} disabled={isDeleting}>
                  {isDeleting ? "Deleting..." : "Delete Employee"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function Dashboard({ role, onLogout, onNavigate, currentPath }) {
  const isAdmin = role === "admin";
  const isEmployeesPage = currentPath === "/admin/employees";
  const [employees, setEmployees] = useState([]);
  const [isEmployeesLoading, setIsEmployeesLoading] = useState(isAdmin);
  const [employeesError, setEmployeesError] = useState("");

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

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const activeCount = employees.filter((employee) => employee.isActive).length;
  const inactiveCount = employees.length - activeCount;
  const departmentCount = new Set(
    employees.map((employee) => employee.department).filter(Boolean),
  ).size;

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5v5l3.5 2" />
            </svg>
          </div>
          <span>Attendly</span>
        </div>
        <button type="button" className="logout-button" onClick={onLogout}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" />
          </svg>
          Logout
        </button>
      </header>

      <div className="dashboard-shell">
        <aside className="dashboard-sidebar" aria-label="Dashboard navigation">
          <span className="sidebar-label">WORKSPACE</span>
          <button
            type="button"
            className={!isEmployeesPage ? "sidebar-link active" : "sidebar-link"}
            onClick={() => onNavigate(isAdmin ? "/admin/dashboard" : "/employee/dashboard")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
            Overview
          </button>
          <button
            type="button"
            className="sidebar-link"
            onClick={() => onNavigate(isAdmin ? "/admin/dashboard" : "/employee/dashboard")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8" />
              <path d="M12 7v5l3 2" />
            </svg>
            {isAdmin ? "Attendance" : "My Attendance"}
          </button>
          <button
            type="button"
            className="sidebar-link"
            onClick={() => onNavigate(isAdmin ? "/admin/dashboard" : "/employee/dashboard")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M8 3v4M16 3v4M3 10h18" />
            </svg>
            Schedule
          </button>
          {isAdmin && (
            <button
              type="button"
              className={isEmployeesPage ? "sidebar-link active" : "sidebar-link"}
              onClick={() => onNavigate("/admin/employees")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="9" cy="8" r="3" />
                <path d="M3 20c.5-4 2.5-6 6-6s5.5 2 6 6M16 7h5M18.5 4.5v5" />
              </svg>
              Employees
            </button>
          )}
        </aside>

        <section className="dashboard-content">
          {isAdmin && isEmployeesPage ? (
            <EmployeesPage
              employees={employees}
              isLoading={isEmployeesLoading}
              loadError={employeesError}
              onReload={loadEmployees}
              onEmployeesChange={setEmployees}
            />
          ) : (
          <>
          <div className="dashboard-title">
            <div>
              <p>{isAdmin ? "ADMIN DASHBOARD" : "EMPLOYEE DASHBOARD"}</p>
              <h1>{isAdmin ? "Good morning, Admin" : "Good morning"}</h1>
            </div>
            <span className="demo-badge">
              {isAdmin
                ? isEmployeesLoading
                  ? "Connecting to API..."
                  : employeesError
                    ? "API offline"
                    : "Live API connected"
                : "Demo workspace"}
            </span>
          </div>

          {isAdmin && employeesError && (
            <div className="employee-error-banner" role="alert">
              <span>{employeesError}</span>
              <button type="button" onClick={loadEmployees} disabled={isEmployeesLoading}>Retry</button>
            </div>
          )}

          <div className="metric-grid">
            {isAdmin ? (
              <>
                <article className="metric-card">
                  <p>Total employees</p>
                  <strong>{isEmployeesLoading ? "—" : employees.length}</strong>
                  <span className="metric-note positive">
                    {isEmployeesLoading ? "Loading from API" : "Synced with database"}
                  </span>
                </article>
                <article className="metric-card">
                  <p>Active employees</p>
                  <strong>{isEmployeesLoading ? "—" : activeCount}</strong>
                  <span className="metric-note positive">
                    {isEmployeesLoading || employees.length === 0
                      ? "From directory"
                      : `${Math.round((activeCount / employees.length) * 100)}% active`}
                  </span>
                </article>
                <article className="metric-card">
                  <p>Inactive</p>
                  <strong>{isEmployeesLoading ? "—" : inactiveCount}</strong>
                  <span className={inactiveCount > 0 ? "metric-note warning" : "metric-note"}>
                    {isEmployeesLoading ? "Loading" : "In directory"}
                  </span>
                </article>
                <article className="metric-card">
                  <p>Departments</p>
                  <strong>{isEmployeesLoading ? "—" : departmentCount}</strong>
                  <span className="metric-note">
                    {isEmployeesLoading ? "Loading" : "Unique departments"}
                  </span>
                </article>
              </>
            ) : (
              <>
                <article className="metric-card"><p>Hours this week</p><strong>32.5</strong><span className="metric-note positive">On track</span></article>
                <article className="metric-card"><p>Days present</p><strong>4</strong><span className="metric-note">This month</span></article>
                <article className="metric-card"><p>Leave balance</p><strong>12</strong><span className="metric-note">Days available</span></article>
                <article className="metric-card"><p>Next shift</p><strong>9:00</strong><span className="metric-note">Tomorrow AM</span></article>
              </>
            )}
          </div>

          <div className="dashboard-grid">
            <article className="dashboard-card attendance-card">
              <div className="card-heading"><div><p>ATTENDANCE</p><h2>{isAdmin ? "Weekly overview" : "Your weekly hours"}</h2></div><span>Mon–Sun</span></div>
              <div className="dashboard-chart" aria-label="Weekly attendance chart">
                {[62, 78, 68, 88, 74, 42, 28].map((height, index) => (
                  <div className="chart-column" key={index}>
                    <i style={{ height: `${height}%` }} />
                    <span>{["M", "T", "W", "T", "F", "S", "S"][index]}</span>
                  </div>
                ))}
              </div>
            </article>

            <article className="dashboard-card activity-card">
              <div className="card-heading"><div><p>ACTIVITY</p><h2>{isAdmin ? "Recent updates" : "Today"}</h2></div></div>
              <div className="activity-list">
                <div><span className="activity-dot blue" /><p><strong>{isAdmin ? "Sophie Chen" : "Clocked in"}</strong><small>{isAdmin ? "Checked in at 8:52 AM" : "8:52 AM"}</small></p></div>
                <div><span className="activity-dot green" /><p><strong>{isAdmin ? "Leave approved" : "Shift scheduled"}</strong><small>{isAdmin ? "Marketing team" : "9:00 AM – 5:30 PM"}</small></p></div>
                <div><span className="activity-dot gray" /><p><strong>{isAdmin ? "Report generated" : "Attendance synced"}</strong><small>{isAdmin ? "December attendance" : "Updated 12 minutes ago"}</small></p></div>
              </div>
            </article>
          </div>
          </>
          )}
        </section>
      </div>
    </main>
  );
}

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState("employee");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formStatus, setFormStatus] = useState("");
  const [authenticatedRole, setAuthenticatedRole] = useState(null);
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [formStatusIsError, setFormStatusIsError] = useState(false);

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (
      (currentPath === "/admin/dashboard" && authenticatedRole !== "admin") ||
      (currentPath === "/employee/dashboard" && authenticatedRole !== "employee") ||
      (currentPath === "/admin/employees" && authenticatedRole !== "admin")
    ) {
      window.history.replaceState({}, "", "/");
    }
  }, [authenticatedRole, currentPath]);

  const navigate = (path) => {
    window.history.pushState({}, "", path);
    setCurrentPath(path);
  };

  const roleCopy = {
    admin: {
      portal: "Admin Portal",
      description: "Sign in to manage employees, attendance, schedules, and reports.",
    },
    employee: {
      portal: "Employee Portal",
      description: "Sign in to view attendance, schedules, and your workday activity.",
    },
  };

  const activeRole = roleCopy[selectedRole];

  const selectRole = (role) => {
    setSelectedRole(role);
    setEmailError("");
    setPasswordError("");
    setFormStatus("");
    setFormStatusIsError(false);
  };

  const validateEmail = (value) => {
    if (!value.trim()) return "Please enter your work email address.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return "Enter a valid email address, such as name@company.com.";
    }
    return "";
  };

  const handleLogin = (event) => {
    event.preventDefault();

    const nextEmailError = validateEmail(email);
    const nextPasswordError = password
      ? ""
      : "Please enter your password.";

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormStatus("");
    setFormStatusIsError(false);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);

      const account = DEMO_ACCOUNTS[selectedRole];
      const normalizedEmail = email.trim().toLowerCase();

      if (
        normalizedEmail !== account.email.toLowerCase() ||
        password !== account.password
      ) {
        setFormStatusIsError(true);
        setFormStatus(
          `Incorrect ${activeRole.portal.toLowerCase()} credentials. Please check the selected role, email, and password.`,
        );
        setPasswordError("The email or password is not valid for this role.");
        return;
      }

      setAuthenticatedRole(selectedRole);
      navigate(selectedRole === "admin" ? "/admin/dashboard" : "/employee/dashboard");
    }, 650);
  };

  const handleLogout = () => {
    setAuthenticatedRole(null);
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setFormStatus("");
    setEmailError("");
    setPasswordError("");
    setFormStatusIsError(false);
    navigate("/");
  };

  const handleForgotPassword = (event) => {
    event.preventDefault();
    setFormStatusIsError(false);
    setFormStatus("Password reset requests should be handled by your organization administrator.");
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

  if (
    currentPath === "/admin/dashboard" &&
    authenticatedRole === "admin"
  ) {
    return (
      <Dashboard
        role="admin"
        onLogout={handleLogout}
        onNavigate={navigate}
        currentPath={currentPath}
      />
    );
  }

  if (
    currentPath === "/admin/employees" &&
    authenticatedRole === "admin"
  ) {
    return (
      <Dashboard
        role="admin"
        onLogout={handleLogout}
        onNavigate={navigate}
        currentPath={currentPath}
      />
    );
  }

  if (
    currentPath === "/employee/dashboard" &&
    authenticatedRole === "employee"
  ) {
    return (
      <Dashboard
        role="employee"
        onLogout={handleLogout}
        onNavigate={navigate}
        currentPath={currentPath}
      />
    );
  }

  return (
    <main className="login-page">
      <section className="brand-panel" aria-label="Employee Attendance overview">
        <div className="brand-header">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5v5l3.5 2" />
            </svg>
          </div>
          <span>Attendly</span>
        </div>

        <div className="brand-copy">
          <p className="eyebrow">WORKFORCE MANAGEMENT</p>
          <h1>Make every workday feel organized.</h1>
          <p className="brand-description">
            Centralize attendance, schedules, and employee activity in one secure workspace.
          </p>
        </div>

        <div className="product-preview" aria-hidden="true">
          <div className="preview-topbar">
            <div className="preview-dots"><i /><i /><i /></div>
            <div className="preview-search" />
          </div>
          <div className="preview-body">
            <aside className="preview-nav">
              <span className="nav-active" />
              <span />
              <span />
              <span />
            </aside>
            <div className="preview-content">
              <div className="preview-heading" />
              <div className="preview-stats">
                <div><small>Present</small><strong>94%</strong></div>
                <div><small>On leave</small><strong>12</strong></div>
                <div><small>Late arrival</small><strong>4</strong></div>
              </div>
              <div className="preview-chart">
                <div className="chart-bars">
                  <i style={{ height: "48%" }} /><i style={{ height: "67%" }} />
                  <i style={{ height: "58%" }} /><i style={{ height: "82%" }} />
                  <i style={{ height: "72%" }} /><i style={{ height: "91%" }} />
                  <i style={{ height: "78%" }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          <span className="status-dot" />
          <span>All systems operational</span>
        </div>
      </section>

      <section className="form-panel" aria-label="Sign in">
        <div className="mobile-brand" aria-hidden="true">
          <div className="brand-mark">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5v5l3.5 2" />
            </svg>
          </div>
          <span>Attendly</span>
        </div>

        <div className="login-card">
          <div className="login-heading">
            <p className="heading-kicker">{activeRole.portal}</p>
            <h2>Welcome back</h2>
            <p>{activeRole.description}</p>
          </div>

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

          {formStatus && (
            <div
              className={formStatusIsError ? "form-status error" : "form-status"}
              role={formStatusIsError ? "alert" : "status"}
              aria-live="polite"
            >
              {formStatus}
            </div>
          )}

          <form onSubmit={handleLogin} noValidate>
            <div className="field-group">
              <label htmlFor="email">Work email</label>
              <div className={emailError ? "input-shell field-error" : "input-shell"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
                <input
                  id="email"
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) setEmailError(validateEmail(event.target.value));
                  }}
                  onBlur={() => setEmailError(validateEmail(email))}
                  autoComplete="email"
                  inputMode="email"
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
                <a href="#forgot-password" className="text-button" onClick={handleForgotPassword}>
                  Forgot password?
                </a>
              </div>
              <div className={passwordError ? "input-shell password-shell field-error" : "input-shell password-shell"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="10" width="14" height="10" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError && event.target.value) setPasswordError("");
                  }}
                  onBlur={() => setPasswordError(password ? "" : "Please enter your password.")}
                  autoComplete="current-password"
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
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10h12M12 6l4 4-4 4" />
                  </svg>
                </>
              )}
            </button>
          </form>

          <p className="support-text">
            Need access? <button type="button" className="text-button">Contact your administrator</button>
          </p>
        </div>

        <p className="copyright">© 2026 Attendly Inc.</p>
      </section>
    </main>
  );
}

export default App;
