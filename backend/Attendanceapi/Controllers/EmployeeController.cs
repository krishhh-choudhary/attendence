using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Attendanceapi.Data;
using Attendanceapi.Models;

namespace Attendanceapi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class EmployeeController : ControllerBase
    {
        private readonly AppDbContext _context;

        public EmployeeController(AppDbContext context)
        {
            _context = context;
        }

        // GET: api/Employee
        [HttpGet]
        public async Task<IActionResult> GetEmployees()
        {
            var employees = await _context.Employees.ToListAsync();
            return Ok(employees);
        }

        // GET: api/Employee/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetEmployee(int id)
        {
            var employee = await _context.Employees
                .FindAsync(id);

            if (employee == null)
                return NotFound();

            return Ok(employee);
        }

        // POST: api/Employee
        [HttpPost]
        public async Task<IActionResult> AddEmployee(Employee employee)
        {
            _context.Employees.Add(employee);
            await _context.SaveChangesAsync();

            return CreatedAtAction(
                nameof(GetEmployee),
                new { id = employee.EmployeeId },
                employee);
        }

        // PUT: api/Employee/1
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateEmployee(
            int id, Employee employee)
        {
            if (id != employee.EmployeeId)
                return BadRequest();

            var existing = await _context.Employees.FindAsync(id);

            if (existing == null)
                return NotFound();

            existing.FullName = employee.FullName;
            existing.Email = employee.Email;
            existing.Department = employee.Department;
            existing.Designation = employee.Designation;
            existing.JoiningDate = employee.JoiningDate;
            existing.IsActive = employee.IsActive;

            await _context.SaveChangesAsync();

            return Ok(existing);
        }

        // DELETE: api/Employee/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteEmployee(int id)
        {
            var employee = await _context.Employees.FindAsync(id);

            if (employee == null)
                return NotFound();

            _context.Employees.Remove(employee);
            await _context.SaveChangesAsync();

            return Ok("Employee deleted successfully");
        }
    }
}