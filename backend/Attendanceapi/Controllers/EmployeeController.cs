using Attendanceapi.Data;
using Attendanceapi.DTOs;
using Attendanceapi.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Attendanceapi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class EmployeeController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IPasswordHasher<User> _passwordHasher;

        public EmployeeController(
            AppDbContext context,
            IPasswordHasher<User> passwordHasher)
        {
            _context = context;
            _passwordHasher = passwordHasher;
        }

        // GET: api/Employee
        [HttpGet]
        public async Task<IActionResult> GetEmployees()
        {
            var employeeIdsWithLogin = await _context.Users
                .AsNoTracking()
                .Where(u => u.EmployeeId != null)
                .Select(u => u.EmployeeId!.Value)
                .ToListAsync();

            var loginSet = employeeIdsWithLogin.ToHashSet();

            var employees = await _context.Employees
                .AsNoTracking()
                .ToListAsync();

            return Ok(employees.Select(e => MapEmployee(e, loginSet.Contains(e.EmployeeId))));
        }

        // GET: api/Employee/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetEmployee(int id)
        {
            var employee = await _context.Employees
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.EmployeeId == id);

            if (employee == null)
                return NotFound();

            var hasLogin = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.EmployeeId == id);

            return Ok(MapEmployee(employee, hasLogin));
        }

        // POST: api/Employee
        [HttpPost]
        public async Task<IActionResult> AddEmployee([FromBody] CreateEmployeeRequest request)
        {
            var hasPassword = !string.IsNullOrEmpty(request.Password);
            if (hasPassword && (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6))
            {
                return BadRequest(new { message = "Password must be at least 6 characters." });
            }

            var fullName = request.FullName.Trim();
            var email = request.Email.Trim();
            var normalizedEmail = email.ToLowerInvariant();

            if (hasPassword)
            {
                var emailInUse = await _context.Users
                    .AsNoTracking()
                    .AnyAsync(u => u.Email == normalizedEmail);

                if (emailInUse)
                {
                    return Conflict(new { message = "A login account with this email already exists." });
                }
            }

            await using var transaction = await _context.Database.BeginTransactionAsync();

            var employee = new Employee
            {
                FullName = fullName,
                Email = email,
                Department = request.Department.Trim(),
                Designation = request.Designation.Trim(),
                JoiningDate = request.JoiningDate,
                IsActive = request.IsActive,
            };

            _context.Employees.Add(employee);
            await _context.SaveChangesAsync();

            if (hasPassword)
            {
                var user = new User
                {
                    FullName = fullName,
                    Email = normalizedEmail,
                    Role = "Employee",
                    IsActive = employee.IsActive,
                    CreatedAt = DateTime.UtcNow,
                    EmployeeId = employee.EmployeeId,
                };
                user.PasswordHash = _passwordHasher.HashPassword(user, request.Password!);

                _context.Users.Add(user);
                try
                {
                    await _context.SaveChangesAsync();
                }
                catch (DbUpdateException)
                {
                    await transaction.RollbackAsync();
                    return Conflict(new { message = "A login account with this email already exists." });
                }
            }

            await transaction.CommitAsync();

            return CreatedAtAction(
                nameof(GetEmployee),
                new { id = employee.EmployeeId },
                MapEmployee(employee, hasPassword));
        }

        // PUT: api/Employee/1
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateEmployee(int id, [FromBody] UpdateEmployeeRequest request)
        {
            if (id != request.EmployeeId)
                return BadRequest(new { message = "Employee ID in the URL does not match the request body." });

            var hasNewPassword = !string.IsNullOrEmpty(request.Password);
            if (hasNewPassword && (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6))
            {
                return BadRequest(new { message = "Password must be at least 6 characters." });
            }

            var existing = await _context.Employees.FindAsync(id);
            if (existing == null)
                return NotFound();

            var fullName = request.FullName.Trim();
            var email = request.Email.Trim();
            var normalizedEmail = email.ToLowerInvariant();

            var linkedUser = await _context.Users
                .FirstOrDefaultAsync(u => u.EmployeeId == id);

            if (linkedUser != null || hasNewPassword)
            {
                var conflictExists = await _context.Users
                    .AsNoTracking()
                    .AnyAsync(u => u.Email == normalizedEmail && (linkedUser == null || u.UserId != linkedUser.UserId));

                if (conflictExists)
                {
                    return Conflict(new { message = "A login account with this email already exists." });
                }
            }

            existing.FullName = fullName;
            existing.Email = email;
            existing.Department = request.Department.Trim();
            existing.Designation = request.Designation.Trim();
            existing.JoiningDate = request.JoiningDate;
            existing.IsActive = request.IsActive;

            var hasLogin = linkedUser != null || hasNewPassword;

            if (linkedUser != null)
            {
                linkedUser.FullName = fullName;
                linkedUser.Email = normalizedEmail;
                linkedUser.IsActive = request.IsActive;
                if (hasNewPassword)
                {
                    linkedUser.PasswordHash = _passwordHasher.HashPassword(linkedUser, request.Password!);
                }
            }
            else if (hasNewPassword)
            {
                var user = new User
                {
                    FullName = fullName,
                    Email = normalizedEmail,
                    Role = "Employee",
                    IsActive = request.IsActive,
                    CreatedAt = DateTime.UtcNow,
                    EmployeeId = existing.EmployeeId,
                };
                user.PasswordHash = _passwordHasher.HashPassword(user, request.Password!);
                _context.Users.Add(user);
            }

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return Conflict(new { message = "A login account with this email already exists." });
            }

            return Ok(MapEmployee(existing, hasLogin));
        }

        // DELETE: api/Employee/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteEmployee(int id)
        {
            var employee = await _context.Employees.FindAsync(id);

            if (employee == null)
                return NotFound();

            var linkedUserIds = await _context.Users
                .Where(u => u.EmployeeId == id)
                .Select(u => u.UserId)
                .ToListAsync();

            var relatedAttendance = await _context.AttendanceRecords
                .Where(a => a.EmployeeId == id || (a.UserId != null && linkedUserIds.Contains(a.UserId.Value)))
                .ToListAsync();

            if (relatedAttendance.Count > 0)
            {
                _context.AttendanceRecords.RemoveRange(relatedAttendance);
            }

            _context.Employees.Remove(employee);
            await _context.SaveChangesAsync();

            return Ok("Employee deleted successfully");
        }

        private static EmployeeResponse MapEmployee(Employee employee, bool hasLogin) => new()
        {
            EmployeeId = employee.EmployeeId,
            FullName = employee.FullName,
            Email = employee.Email,
            Department = employee.Department,
            Designation = employee.Designation,
            JoiningDate = employee.JoiningDate,
            IsActive = employee.IsActive,
            HasLogin = hasLogin,
        };
    }
}