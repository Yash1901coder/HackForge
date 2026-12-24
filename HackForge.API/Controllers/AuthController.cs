
using HackForge.API.Data;
using HackForge.API.DTOs;
using HackForge.API.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.WebUtilities;
using System.Collections.Concurrent;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly PasswordHasher<User> _passwordHasher;
        private readonly IConfiguration _configuration;
        private readonly IWebHostEnvironment _environment;

        private static readonly ConcurrentDictionary<string, ResetTokenData>
            ResetTokens = new();

        private static readonly ConcurrentDictionary<string, VerificationTokenData>
            VerificationTokens = new();

        public AuthController(
            ApplicationDbContext context,
            IConfiguration configuration,
            IWebHostEnvironment environment)
        {
            _context = context;
            _configuration = configuration;
            _environment = environment;
            _passwordHasher = new PasswordHasher<User>();
        }

        // REGISTER

        [HttpPost("register")]
        public async Task<IActionResult> Register(RegisterDto request)
        {
            // Check whether email is already registered
            var email = request.Email.Trim().ToLower();

            var existingUser = await _context.Users
                .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

            if (existingUser != null)
            {
                return BadRequest(new
                {
                    message = "Email is already registered."
                });
            }

            // Validate selected institution, if provided
            Institution? institution = null;

            if (request.InstitutionId.HasValue)
            {
                institution = await _context.Institutions
                    .FirstOrDefaultAsync(i =>
                        i.Id == request.InstitutionId.Value &&
                        i.IsApproved);

                if (institution == null)
                {
                    return BadRequest(new
                    {
                        message = "Invalid or unapproved institution. Please select an approved college or university."
                    });
                }
            }

            // Create new user
            var user = new User
            {
                FullName = request.FullName.Trim(),
                Email = email,
                Role = "Participant",
                IsEmailVerified = false,
                InstitutionId = institution?.Id
            };

            // Hash password
            user.Password = _passwordHasher.HashPassword(
                user,
                request.Password
            );

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "User registered successfully! Please verify your email before logging in.",
                userId = user.Id,
                fullName = user.FullName,
                email = user.Email,
                institutionId = user.InstitutionId,
                institutionName = institution?.Name,
                isEmailVerified = user.IsEmailVerified
            });
        }


        // LOGIN
        [HttpPost("login")]
        public async Task<IActionResult> Login(LoginDto request)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Email == request.Email);

            if (user == null)
            {
                return Unauthorized(new
                {
                    message = "Invalid email or password."
                });
            }

            var result = _passwordHasher.VerifyHashedPassword(
                user,
                user.Password,
                request.Password
            );

            if (result == PasswordVerificationResult.Failed)
            {
                return Unauthorized(new
                {
                    message = "Invalid email or password."
                });
            }

            if (!user.IsEmailVerified)
            {
                return StatusCode(403, new
                {
                    message = "Please verify your email before logging in."
                });
            }

            var jwtKey = _configuration["Jwt:Key"];

            if (string.IsNullOrWhiteSpace(jwtKey))
            {
                return StatusCode(500, new
                {
                    message = "JWT configuration is missing."
                });
            }

            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.FullName),
                new Claim(ClaimTypes.Email, user.Email),
                new Claim(ClaimTypes.Role, user.Role)
            };

            var key = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtKey)
            );

            var credentials = new SigningCredentials(
                key,
                SecurityAlgorithms.HmacSha256
            );

            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddHours(2),
                signingCredentials: credentials
            );

            var tokenString = new JwtSecurityTokenHandler()
                .WriteToken(token);

            return Ok(new
            {
                message = "Login successful!",
                userId = user.Id,
                fullName = user.FullName,
                email = user.Email,
                role = user.Role,
                isEmailVerified = user.IsEmailVerified,
                token = tokenString
            });
        }

        // SEND EMAIL VERIFICATION TOKEN
        [HttpPost("send-verification-token")]
        public async Task<IActionResult> SendVerificationToken(
            SendVerificationTokenRequest request)
        {
            if (!_environment.IsDevelopment())
            {
                return BadRequest(new
                {
                    message = "Demo email verification is available only in Development mode."
                });
            }

            if (string.IsNullOrWhiteSpace(request.Email))
            {
                return BadRequest(new
                {
                    message = "Email is required."
                });
            }

            var email = request.Email.Trim();

            var user = await _context.Users.FirstOrDefaultAsync(
                u => u.Email.ToLower() == email.ToLower()
            );

            if (user == null)
            {
                return NotFound(new
                {
                    message = "No account found with this email."
                });
            }

            if (user.IsEmailVerified)
            {
                return BadRequest(new
                {
                    message = "This email is already verified."
                });
            }

            var randomBytes = RandomNumberGenerator.GetBytes(32);

            var verificationToken = WebEncoders.Base64UrlEncode(randomBytes);

            var tokenHash = Convert.ToHexString(
                SHA256.HashData(
                    Encoding.UTF8.GetBytes(verificationToken)
                )
            );

            // Remove older tokens for this user.
            foreach (var existingToken in VerificationTokens)
            {
                if (existingToken.Value.UserId == user.Id)
                {
                    VerificationTokens.TryRemove(
                        existingToken.Key,
                        out _
                    );
                }
            }

            VerificationTokens[tokenHash] = new VerificationTokenData
            {
                UserId = user.Id,
                ExpiresAt = DateTime.UtcNow.AddMinutes(15)
            };

            return Ok(new
            {
                message = "Email verification token generated successfully.",
                email = user.Email,
                verificationToken = verificationToken,
                expiresInMinutes = 15,
                note = "Demo only. Token is returned in Swagger instead of being emailed."
            });
        }

        // VERIFY EMAIL
        [HttpPost("verify-email")]
        public async Task<IActionResult> VerifyEmail(
            VerifyEmailRequest request)
        {
            if (!_environment.IsDevelopment())
            {
                return BadRequest(new
                {
                    message = "Demo email verification is available only in Development mode."
                });
            }

            if (string.IsNullOrWhiteSpace(request.Token))
            {
                return BadRequest(new
                {
                    message = "Verification token is required."
                });
            }

            var tokenHash = Convert.ToHexString(
                SHA256.HashData(
                    Encoding.UTF8.GetBytes(request.Token)
                )
            );

            if (!VerificationTokens.TryGetValue(
                tokenHash,
                out var tokenData))
            {
                return BadRequest(new
                {
                    message = "Invalid or expired verification token."
                });
            }

            if (tokenData.ExpiresAt <= DateTime.UtcNow)
            {
                VerificationTokens.TryRemove(tokenHash, out _);

                return BadRequest(new
                {
                    message = "Verification token has expired. Request a new token."
                });
            }

            var user = await _context.Users.FindAsync(tokenData.UserId);

            if (user == null)
            {
                VerificationTokens.TryRemove(tokenHash, out _);

                return NotFound(new
                {
                    message = "User account not found."
                });
            }

            user.IsEmailVerified = true;

            await _context.SaveChangesAsync();

            VerificationTokens.TryRemove(tokenHash, out _);

            return Ok(new
            {
                message = "Email verified successfully! You can now login.",
                email = user.Email,
                isEmailVerified = user.IsEmailVerified
            });
        }

        // FORGOT PASSWORD
        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword(
            ForgotPasswordRequest request)
        {
            if (!_environment.IsDevelopment())
            {
                return BadRequest(new
                {
                    message = "Demo password reset is available only in Development mode."
                });
            }

            if (string.IsNullOrWhiteSpace(request.Email))
            {
                return BadRequest(new
                {
                    message = "Email is required."
                });
            }

            var user = await _context.Users.FirstOrDefaultAsync(
                u => u.Email.ToLower() == request.Email.Trim().ToLower()
            );

            if (user == null)
            {
                return NotFound(new
                {
                    message = "No account found with this email."
                });
            }

            var randomBytes = RandomNumberGenerator.GetBytes(32);

            var resetToken = WebEncoders.Base64UrlEncode(randomBytes);

            var tokenHash = Convert.ToHexString(
                SHA256.HashData(
                    Encoding.UTF8.GetBytes(resetToken)
                )
            );

            ResetTokens[tokenHash] = new ResetTokenData
            {
                UserId = user.Id,
                ExpiresAt = DateTime.UtcNow.AddMinutes(10)
            };

            return Ok(new
            {
                message = "Password reset token generated successfully.",
                email = user.Email,
                resetToken = resetToken,
                expiresInMinutes = 10,
                note = "Demo only. Do not use this token in production."
            });
        }

        // VERIFY RESET TOKEN
        [HttpPost("verify-reset-token")]
        public IActionResult VerifyResetToken(
            VerifyResetTokenRequest request)
        {
            if (!_environment.IsDevelopment())
            {
                return BadRequest(new
                {
                    message = "Demo password reset is available only in Development mode."
                });
            }

            if (string.IsNullOrWhiteSpace(request.Token))
            {
                return BadRequest(new
                {
                    message = "Reset token is required."
                });
            }

            var tokenHash = Convert.ToHexString(
                SHA256.HashData(
                    Encoding.UTF8.GetBytes(request.Token)
                )
            );

            if (!ResetTokens.TryGetValue(tokenHash, out var tokenData))
            {
                return BadRequest(new
                {
                    message = "Invalid or expired reset token."
                });
            }

            if (tokenData.ExpiresAt <= DateTime.UtcNow)
            {
                ResetTokens.TryRemove(tokenHash, out _);

                return BadRequest(new
                {
                    message = "Reset token has expired."
                });
            }

            return Ok(new
            {
                message = "Reset token is valid.",
                expiresAt = tokenData.ExpiresAt
            });
        }

        // RESET PASSWORD
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword(
            ResetPasswordRequest request)
        {
            if (!_environment.IsDevelopment())
            {
                return BadRequest(new
                {
                    message = "Demo password reset is available only in Development mode."
                });
            }

            if (string.IsNullOrWhiteSpace(request.Token))
            {
                return BadRequest(new
                {
                    message = "Reset token is required."
                });
            }

            if (string.IsNullOrWhiteSpace(request.NewPassword) ||
                request.NewPassword.Length < 8)
            {
                return BadRequest(new
                {
                    message = "New password must contain at least 8 characters."
                });
            }

            var tokenHash = Convert.ToHexString(
                SHA256.HashData(
                    Encoding.UTF8.GetBytes(request.Token)
                )
            );

            if (!ResetTokens.TryGetValue(tokenHash, out var tokenData))
            {
                return BadRequest(new
                {
                    message = "Invalid or expired reset token."
                });
            }

            if (tokenData.ExpiresAt <= DateTime.UtcNow)
            {
                ResetTokens.TryRemove(tokenHash, out _);

                return BadRequest(new
                {
                    message = "Reset token has expired."
                });
            }

            var user = await _context.Users.FindAsync(tokenData.UserId);

            if (user == null)
            {
                ResetTokens.TryRemove(tokenHash, out _);

                return NotFound(new
                {
                    message = "User account not found."
                });
            }

            user.Password = _passwordHasher.HashPassword(
                user,
                request.NewPassword
            );

            await _context.SaveChangesAsync();

            ResetTokens.TryRemove(tokenHash, out _);

            return Ok(new
            {
                message = "Password reset successfully! You can now login with your new password."
            });
        }

        // REQUEST MODELS

        public class SendVerificationTokenRequest
        {
            public string Email { get; set; } = string.Empty;
        }

        public class VerifyEmailRequest
        {
            public string Token { get; set; } = string.Empty;
        }

        public class ForgotPasswordRequest
        {
            public string Email { get; set; } = string.Empty;
        }

        public class VerifyResetTokenRequest
        {
            public string Token { get; set; } = string.Empty;
        }

        public class ResetPasswordRequest
        {
            public string Token { get; set; } = string.Empty;
            public string NewPassword { get; set; } = string.Empty;
        }

        // TOKEN DATA MODELS

        private class ResetTokenData
        {
            public int UserId { get; set; }
            public DateTime ExpiresAt { get; set; }
        }

        private class VerificationTokenData
        {
            public int UserId { get; set; }
            public DateTime ExpiresAt { get; set; }
        }
    }
}
