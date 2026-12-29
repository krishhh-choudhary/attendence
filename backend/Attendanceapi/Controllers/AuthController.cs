using System.Text.RegularExpressions;
using Attendanceapi.Data;
using Attendanceapi.DTOs;
using Attendanceapi.Models;
using Attendanceapi.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Attendanceapi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IPasswordHasher<User> _passwordHasher;
        private readonly IJwtTokenService _jwtTokenService;

        public AuthController(
            AppDbContext context,
            IPasswordHasher<User> passwordHasher,
            IJwtTokenService jwtTokenService)
        {
            _context = context;
            _passwordHasher = passwordHasher;
            _jwtTokenService = jwtTokenService;
        }

        // POST: api/Auth/register
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var fullName = request.FullName.Trim();

            var emailExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.Email == normalizedEmail);

            if (emailExists)
            {
                return Conflict(new { message = "An account with this email already exists." });
            }

            var user = new User
            {
                FullName = fullName,
                Email = normalizedEmail,
                Role = "Employee",
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
            };

            user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);

            _context.Users.Add(user);
            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return Conflict(new { message = "An account with this email already exists." });
            }

            var (token, expiresAt) = _jwtTokenService.GenerateToken(user);

            return StatusCode(StatusCodes.Status201Created, new AuthResponse
            {
                Message = "Registration successful.",
                Token = token,
                ExpiresAt = expiresAt,
                User = MapUser(user),
            });
        }

        // POST: api/Auth/login
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            var identifier = request.Email.Trim();
            User? user;

            var employeeId = TryParseEmployeeId(identifier);
            if (employeeId.HasValue)
            {
                user = await _context.Users
                    .FirstOrDefaultAsync(u => u.EmployeeId == employeeId.Value);
            }
            else
            {
                var normalizedEmail = identifier.ToLowerInvariant();
                user = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email == normalizedEmail);
            }

            if (user == null || !user.IsActive)
            {
                return Unauthorized(new { message = "Invalid email/ID or password." });
            }

            var verificationResult = _passwordHasher.VerifyHashedPassword(
                user, user.PasswordHash, request.Password);

            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return Unauthorized(new { message = "Invalid email/ID or password." });
            }

            if (!string.IsNullOrWhiteSpace(request.Role) &&
                !string.Equals(user.Role, request.Role.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                return Unauthorized(new { message = "Invalid email/ID or password for the selected role." });
            }

            if (verificationResult == PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
                await _context.SaveChangesAsync();
            }

            var (token, expiresAt) = _jwtTokenService.GenerateToken(user);

            return Ok(new AuthResponse
            {
                Message = "Login successful.",
                Token = token,
                ExpiresAt = expiresAt,
                User = MapUser(user),
            });
        }

        private static int? TryParseEmployeeId(string identifier)
        {
            var match = Regex.Match(identifier, @"^(?:EMP-)?(\d+)$", RegexOptions.IgnoreCase);
            if (match.Success && int.TryParse(match.Groups[1].Value, out var id) && id > 0)
            {
                return id;
            }
            return null;
        }

        private static UserResponse MapUser(User user) => new()
        {
            UserId = user.UserId,
            EmployeeId = user.EmployeeId,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role,
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt,
        };
    }
}
