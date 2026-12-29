using System.ComponentModel.DataAnnotations;

namespace Attendanceapi.DTOs
{
    public class PunchInRequest
    {
        public int? UserId { get; set; }

        public int? EmployeeId { get; set; }

        [MaxLength(120)]
        public string? EmployeeName { get; set; }

        public string? PhotoDataUrl { get; set; }

        [MaxLength(300)]
        public string? Notes { get; set; }
    }

    public class PunchOutRequest
    {
        public int? UserId { get; set; }

        public int? EmployeeId { get; set; }

        [MaxLength(300)]
        public string? Notes { get; set; }
    }

    public class AttendanceRecordResponse
    {
        public int AttendanceId { get; set; }
        public int? UserId { get; set; }
        public int? EmployeeId { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public string EmployeeCode { get; set; } = string.Empty;
        public DateTime WorkDate { get; set; }
        public DateTime PunchInTime { get; set; }
        public DateTime? PunchOutTime { get; set; }
        public string? PunchInPhoto { get; set; }
        public string? PunchInNotes { get; set; }
        public string? PunchOutNotes { get; set; }
        public string Status { get; set; } = string.Empty;
        public int? TotalMinutes { get; set; }
    }

    public class AttendanceStatusResponse
    {
        public bool IsPunchedIn { get; set; }
        public AttendanceRecordResponse? ActiveRecord { get; set; }
        public List<AttendanceRecordResponse> Records { get; set; } = [];
    }
}
