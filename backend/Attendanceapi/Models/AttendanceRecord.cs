using System.ComponentModel.DataAnnotations;

namespace Attendanceapi.Models
{
    public class AttendanceRecord
    {
        [Key]
        public int AttendanceId { get; set; }

        public int? UserId { get; set; }

        public User? User { get; set; }

        public int? EmployeeId { get; set; }

        public Employee? Employee { get; set; }

        [Required]
        [MaxLength(120)]
        public string EmployeeName { get; set; } = string.Empty;

        [Required]
        [MaxLength(24)]
        public string EmployeeCode { get; set; } = string.Empty;

        public DateTime WorkDate { get; set; }

        public DateTime PunchInTime { get; set; }

        public DateTime? PunchOutTime { get; set; }

        public string? PunchInPhoto { get; set; }

        [MaxLength(300)]
        public string? PunchInNotes { get; set; }

        [MaxLength(300)]
        public string? PunchOutNotes { get; set; }

        [Required]
        [MaxLength(30)]
        public string Status { get; set; } = "Punched In";

        public int? TotalMinutes { get; set; }
    }
}
