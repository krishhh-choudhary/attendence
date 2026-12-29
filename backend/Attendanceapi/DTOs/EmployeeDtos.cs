using System.ComponentModel.DataAnnotations;

namespace Attendanceapi.DTOs
{
    public class CreateEmployeeRequest
    {
        [Required]
        [StringLength(120, MinimumLength = 1)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [StringLength(256)]
        public string Email { get; set; } = string.Empty;

        public string Department { get; set; } = string.Empty;

        public string Designation { get; set; } = string.Empty;

        public DateTime JoiningDate { get; set; } = DateTime.Today;

        public bool IsActive { get; set; } = true;

        /// <summary>
        /// Optional login password (minimum 6 characters). When provided, creates a linked Employee login account.
        /// </summary>
        [StringLength(100)]
        public string? Password { get; set; }
    }

    public class UpdateEmployeeRequest
    {
        public int EmployeeId { get; set; }

        [Required]
        [StringLength(120, MinimumLength = 1)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [StringLength(256)]
        public string Email { get; set; } = string.Empty;

        public string Department { get; set; } = string.Empty;

        public string Designation { get; set; } = string.Empty;

        public DateTime JoiningDate { get; set; } = DateTime.Today;

        public bool IsActive { get; set; } = true;

        /// <summary>
        /// Optional new login password (minimum 6 characters). Leave empty to keep the existing password.
        /// </summary>
        [StringLength(100)]
        public string? Password { get; set; }
    }

    public class EmployeeResponse
    {
        public int EmployeeId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Department { get; set; } = string.Empty;
        public string Designation { get; set; } = string.Empty;
        public DateTime JoiningDate { get; set; }
        public bool IsActive { get; set; }
        public bool HasLogin { get; set; }
    }
}
