using System.ComponentModel.DataAnnotations;

namespace Attendanceapi.DTOs
{
    public class RegisterRequest
    {
        [Required]
        [StringLength(120, MinimumLength = 2)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [StringLength(256)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [StringLength(100, MinimumLength = 6)]
        public string Password { get; set; } = string.Empty;
    }

    public class LoginRequest
    {
        /// <summary>
        /// Email address or Employee ID (for example, "EMP-005" or "5").
        /// </summary>
        [Required]
        [StringLength(256)]
        public string Email { get; set; } = string.Empty;

        [Required]
        public string Password { get; set; } = string.Empty;

        /// <summary>
        /// Optional portal role check ("Admin" or "Employee").
        /// </summary>
        [StringLength(20)]
        public string? Role { get; set; }
    }

    public class UserResponse
    {
        public int UserId { get; set; }
        public int? EmployeeId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class AuthResponse
    {
        public string Message { get; set; } = string.Empty;
        public string Token { get; set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        public UserResponse User { get; set; } = new();
    }
}
