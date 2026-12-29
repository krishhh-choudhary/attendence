using System.Text.RegularExpressions;
using Attendanceapi.Data;
using Attendanceapi.DTOs;
using Attendanceapi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Attendanceapi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public partial class AttendanceController : ControllerBase
    {
        private const int MaxPhotoDataUrlLength = 1_000_000;
        private readonly AppDbContext _context;

        public AttendanceController(AppDbContext context)
        {
            _context = context;
        }

        [GeneratedRegex(@"^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$", RegexOptions.IgnoreCase)]
        private static partial Regex PhotoDataUrlRegex();

        // GET: api/Attendance
        [HttpGet]
        public async Task<IActionResult> GetRecords(
            [FromQuery] int? employeeId,
            [FromQuery] int? userId,
            [FromQuery] DateTime? date)
        {
            var query = _context.AttendanceRecords.AsNoTracking().AsQueryable();

            if (employeeId.HasValue && userId.HasValue)
            {
                query = query.Where(a => a.EmployeeId == employeeId.Value || a.UserId == userId.Value);
            }
            else if (employeeId.HasValue)
            {
                query = query.Where(a => a.EmployeeId == employeeId.Value);
            }
            else if (userId.HasValue)
            {
                query = query.Where(a => a.UserId == userId.Value);
            }

            if (date.HasValue)
            {
                var targetDate = date.Value.Date;
                query = query.Where(a => a.WorkDate == targetDate);
            }

            var records = await query
                .OrderByDescending(a => a.PunchInTime)
                .Take(200)
                .ToListAsync();

            return Ok(records.Select(MapRecord));
        }

        // GET: api/Attendance/status?userId=1&employeeId=5
        [HttpGet("status")]
        public async Task<IActionResult> GetStatus(
            [FromQuery] int? userId,
            [FromQuery] int? employeeId)
        {
            if (!userId.HasValue && !employeeId.HasValue)
            {
                return BadRequest(new { message = "Either userId or employeeId is required." });
            }

            var resolved = await ResolveActorAsync(userId, employeeId, null);
            var query = BuildActorQuery(resolved.UserId, resolved.EmployeeId);

            var records = await query
                .OrderByDescending(a => a.PunchInTime)
                .Take(30)
                .ToListAsync();

            var active = records.FirstOrDefault(r => r.PunchOutTime == null);

            return Ok(new AttendanceStatusResponse
            {
                IsPunchedIn = active != null,
                ActiveRecord = active != null ? MapRecord(active) : null,
                Records = records.Select(MapRecord).ToList(),
            });
        }

        // POST: api/Attendance/punch-in
        [HttpPost("punch-in")]
        public async Task<IActionResult> PunchIn([FromBody] PunchInRequest request)
        {
            if (!request.UserId.HasValue && !request.EmployeeId.HasValue)
            {
                return BadRequest(new { message = "Either userId or employeeId is required to punch in." });
            }

            var photo = request.PhotoDataUrl?.Trim();
            if (!string.IsNullOrEmpty(photo))
            {
                if (photo.Length > MaxPhotoDataUrlLength)
                {
                    return BadRequest(new { message = "Captured photo exceeds the maximum allowed size." });
                }

                if (!PhotoDataUrlRegex().IsMatch(photo))
                {
                    return BadRequest(new { message = "Captured photo must be a valid JPEG, PNG, or WebP base64 image." });
                }
            }

            var resolved = await ResolveActorAsync(request.UserId, request.EmployeeId, request.EmployeeName);
            if (!resolved.Found)
            {
                return NotFound(new { message = "Employee or user account could not be found." });
            }

            if (!resolved.IsActive)
            {
                return Unauthorized(new { message = "Inactive accounts cannot punch in." });
            }

            var existingOpen = await BuildActorQuery(resolved.UserId, resolved.EmployeeId)
                .OrderByDescending(a => a.PunchInTime)
                .FirstOrDefaultAsync(a => a.PunchOutTime == null);

            if (existingOpen != null)
            {
                return Conflict(new
                {
                    message = "You are already punched in.",
                    record = MapRecord(existingOpen),
                });
            }

            var nowUtc = DateTime.UtcNow;
            var record = new AttendanceRecord
            {
                UserId = resolved.UserId,
                EmployeeId = resolved.EmployeeId,
                EmployeeName = resolved.EmployeeName,
                EmployeeCode = resolved.EmployeeCode,
                WorkDate = DateTime.Today,
                PunchInTime = nowUtc,
                PunchInPhoto = string.IsNullOrEmpty(photo) ? null : photo,
                PunchInNotes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
                Status = "Punched In",
            };

            _context.AttendanceRecords.Add(record);
            await _context.SaveChangesAsync();

            return StatusCode(StatusCodes.Status201Created, MapRecord(record));
        }

        // POST: api/Attendance/punch-out
        [HttpPost("punch-out")]
        public async Task<IActionResult> PunchOut([FromBody] PunchOutRequest request)
        {
            if (!request.UserId.HasValue && !request.EmployeeId.HasValue)
            {
                return BadRequest(new { message = "Either userId or employeeId is required to punch out." });
            }

            var resolved = await ResolveActorAsync(request.UserId, request.EmployeeId, null);
            var activeRecord = await BuildActorQuery(resolved.UserId, resolved.EmployeeId)
                .OrderByDescending(a => a.PunchInTime)
                .FirstOrDefaultAsync(a => a.PunchOutTime == null);

            if (activeRecord == null)
            {
                return Conflict(new { message = "You are not currently punched in." });
            }

            var nowUtc = DateTime.UtcNow;
            var punchInUtc = DateTime.SpecifyKind(activeRecord.PunchInTime, DateTimeKind.Utc);
            var elapsedMinutes = Math.Max(0, (int)Math.Round((nowUtc - punchInUtc).TotalMinutes));

            activeRecord.PunchOutTime = nowUtc;
            activeRecord.PunchOutNotes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();
            activeRecord.Status = "Completed";
            activeRecord.TotalMinutes = elapsedMinutes;

            await _context.SaveChangesAsync();

            return Ok(MapRecord(activeRecord));
        }

        private IQueryable<AttendanceRecord> BuildActorQuery(int? userId, int? employeeId)
        {
            var query = _context.AttendanceRecords.AsQueryable();

            if (employeeId.HasValue && userId.HasValue)
            {
                return query.Where(a => a.EmployeeId == employeeId.Value || a.UserId == userId.Value);
            }

            if (employeeId.HasValue)
            {
                return query.Where(a => a.EmployeeId == employeeId.Value);
            }

            return query.Where(a => a.UserId == userId);
        }

        private async Task<(bool Found, bool IsActive, int? UserId, int? EmployeeId, string EmployeeName, string EmployeeCode)> ResolveActorAsync(
            int? userId,
            int? employeeId,
            string? fallbackName)
        {
            User? user = null;
            Employee? employee = null;

            if (userId.HasValue)
            {
                user = await _context.Users
                    .AsNoTracking()
                    .FirstOrDefaultAsync(u => u.UserId == userId.Value);
            }

            var targetEmployeeId = employeeId ?? user?.EmployeeId;
            if (targetEmployeeId.HasValue)
            {
                employee = await _context.Employees
                    .AsNoTracking()
                    .FirstOrDefaultAsync(e => e.EmployeeId == targetEmployeeId.Value);
            }

            if (user == null && employee != null)
            {
                user = await _context.Users
                    .AsNoTracking()
                    .FirstOrDefaultAsync(u => u.EmployeeId == employee.EmployeeId);
            }

            if (user == null && employee == null)
            {
                return (false, false, userId, employeeId, fallbackName ?? "Employee", "EMP");
            }

            var isActive = (user?.IsActive ?? true) && (employee?.IsActive ?? true);
            var resolvedUserId = user?.UserId;
            var resolvedEmployeeId = employee?.EmployeeId ?? user?.EmployeeId;
            var resolvedName = employee?.FullName
                ?? user?.FullName
                ?? (!string.IsNullOrWhiteSpace(fallbackName) ? fallbackName.Trim() : "Employee");

            var resolvedCode = resolvedEmployeeId.HasValue
                ? $"EMP-{resolvedEmployeeId.Value:D3}"
                : $"USR-{resolvedUserId!.Value:D3}";

            return (true, isActive, resolvedUserId, resolvedEmployeeId, resolvedName, resolvedCode);
        }

        private static AttendanceRecordResponse MapRecord(AttendanceRecord record) => new()
        {
            AttendanceId = record.AttendanceId,
            UserId = record.UserId,
            EmployeeId = record.EmployeeId,
            EmployeeName = record.EmployeeName,
            EmployeeCode = record.EmployeeCode,
            WorkDate = record.WorkDate,
            PunchInTime = DateTime.SpecifyKind(record.PunchInTime, DateTimeKind.Utc),
            PunchOutTime = record.PunchOutTime.HasValue
                ? DateTime.SpecifyKind(record.PunchOutTime.Value, DateTimeKind.Utc)
                : null,
            PunchInPhoto = record.PunchInPhoto,
            PunchInNotes = record.PunchInNotes,
            PunchOutNotes = record.PunchOutNotes,
            Status = record.Status,
            TotalMinutes = record.TotalMinutes,
        };
    }
}
