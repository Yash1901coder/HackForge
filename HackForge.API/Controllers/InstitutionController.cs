
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class InstitutionController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public InstitutionController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ==========================================
        // REGISTER A NEW COLLEGE OR UNIVERSITY
        // ==========================================

        [HttpPost("register")]
        [AllowAnonymous]
        public async Task<IActionResult> RegisterInstitution(
            [FromBody] InstitutionRegistrationRequest request)
        {
            string code = request.InstitutionCode.Trim().ToUpper();
            string email = request.OfficialEmail.Trim().ToLower();

            bool alreadyExists = await _context.Institutions.AnyAsync(i =>
                i.InstitutionCode == code ||
                i.OfficialEmail == email);

            if (alreadyExists)
            {
                return Conflict(new
                {
                    message = "Institution code or official email already exists."
                });
            }

            var institution = new Institution
            {
                Name = request.Name.Trim(),
                InstitutionCode = code,
                OfficialEmail = email,
                Address = request.Address?.Trim() ?? "",
                City = request.City?.Trim() ?? "",
                Country = request.Country?.Trim() ?? "",
                Website = request.Website?.Trim() ?? "",
                IsApproved = false,
                CreatedAt = DateTime.UtcNow
            };

            _context.Institutions.Add(institution);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Institution registration submitted successfully. Waiting for admin approval.",
                institutionId = institution.Id,
                institutionName = institution.Name,
                isApproved = institution.IsApproved
            });
        }

        // ==========================================
        // GET APPROVED INSTITUTIONS - PUBLIC
        // ==========================================

        [HttpGet("approved")]
        [AllowAnonymous]
        public async Task<IActionResult> GetApprovedInstitutions()
        {
            var institutions = await _context.Institutions
                .AsNoTracking()
                .Where(i => i.IsApproved)
                .OrderBy(i => i.Name)
                .Select(i => new
                {
                    i.Id,
                    i.Name,
                    i.InstitutionCode,
                    i.City,
                    i.Country
                })
                .ToListAsync();

            return Ok(institutions);
        }

        // ==========================================
        // GET ALL INSTITUTIONS - ADMIN ONLY
        // ==========================================

        [HttpGet]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetInstitutions()
        {
            var institutions = await _context.Institutions
                .AsNoTracking()
                .OrderByDescending(i => i.CreatedAt)
                .Select(i => new
                {
                    i.Id,
                    i.Name,
                    i.InstitutionCode,
                    i.OfficialEmail,
                    i.City,
                    i.Country,
                    i.IsApproved,
                    i.CreatedAt
                })
                .ToListAsync();

            return Ok(institutions);
        }

        // ==========================================
        // APPROVE INSTITUTION - ADMIN ONLY
        // ==========================================

        [HttpPut("{id}/approve")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> ApproveInstitution(int id)
        {
            var institution = await _context.Institutions.FindAsync(id);

            if (institution == null)
            {
                return NotFound(new
                {
                    message = "Institution not found."
                });
            }

            if (institution.IsApproved)
            {
                return BadRequest(new
                {
                    message = "Institution is already approved."
                });
            }

            institution.IsApproved = true;

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Institution approved successfully.",
                institutionId = institution.Id,
                institutionName = institution.Name,
                isApproved = institution.IsApproved
            });
        }

        // ==========================================
        // GET STUDENTS OF OWN INSTITUTION
        // INSTITUTION ADMIN ONLY
        // ==========================================

        [HttpGet("students")]
        [Authorize(Roles = "InstitutionAdmin")]
        public async Task<IActionResult> GetInstitutionStudents()
        {
            int? institutionId = await GetCurrentInstitutionId();

            if (institutionId == null)
            {
                return BadRequest(new
                {
                    message = "Your account is not linked to an institution."
                });
            }

            var students = await _context.Users
                .AsNoTracking()
                .Where(u =>
                    u.InstitutionId == institutionId &&
                    u.Role == "Participant")
                .OrderBy(u => u.FullName)
                .Select(u => new
                {
                    u.Id,
                    u.FullName,
                    u.Email,
                    u.Role,
                    u.IsEmailVerified,
                    u.IsInstitutionVerified,
                    u.InstitutionId
                })
                .ToListAsync();

            return Ok(new
            {
                institutionId,
                totalStudents = students.Count,
                students
            });
        }

        // ==========================================
        // VERIFY OR UNVERIFY A STUDENT
        // INSTITUTION ADMIN ONLY
        // ==========================================

        [HttpPut("students/{userId:int}/verification")]
        [Authorize(Roles = "InstitutionAdmin")]
        public async Task<IActionResult> UpdateStudentVerification(
            int userId,
            [FromBody] StudentVerificationRequest request)
        {
            int? institutionId = await GetCurrentInstitutionId();

            if (institutionId == null)
            {
                return BadRequest(new
                {
                    message = "Your account is not linked to an institution."
                });
            }

            var student = await _context.Users.FirstOrDefaultAsync(u =>
                u.Id == userId &&
                u.InstitutionId == institutionId &&
                u.Role == "Participant");

            if (student == null)
            {
                return NotFound(new
                {
                    message = "Student not found in your institution."
                });
            }

            student.IsInstitutionVerified = request.IsVerified;

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = request.IsVerified
                    ? "Student institution verification completed successfully."
                    : "Student institution verification has been revoked.",

                studentId = student.Id,
                studentName = student.FullName,
                institutionId = student.InstitutionId,
                isInstitutionVerified = student.IsInstitutionVerified
            });
        }

        // ==========================================
        // GET LOGGED-IN INSTITUTION ADMIN'S INSTITUTION ID
        // ==========================================

        private async Task<int?> GetCurrentInstitutionId()
        {
            string? userIdValue =
                User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("sub");

            if (!int.TryParse(userIdValue, out int userId))
            {
                return null;
            }

            var currentUser = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Id == userId);

            return currentUser?.InstitutionId;
        }
    }

    // ==========================================
    // INSTITUTION REGISTRATION REQUEST
    // ==========================================

    public class InstitutionRegistrationRequest
    {
        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.StringLength(150)]
        public string Name { get; set; } = string.Empty;

        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.StringLength(50)]
        public string InstitutionCode { get; set; } = string.Empty;

        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.EmailAddress]
        public string OfficialEmail { get; set; } = string.Empty;

        public string? Address { get; set; }
        public string? City { get; set; }
        public string? Country { get; set; }
        public string? Website { get; set; }
    }

    // ==========================================
    // STUDENT VERIFICATION REQUEST
    // ==========================================

    public class StudentVerificationRequest
    {
        public bool IsVerified { get; set; }
    }
}
