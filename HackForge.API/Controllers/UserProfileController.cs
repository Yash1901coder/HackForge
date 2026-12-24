
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class UserProfileController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public UserProfileController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/UserProfile/2
        // Get complete user profile
        [HttpGet("{userId}")]
        public async Task<IActionResult> GetUserProfile(int userId)
        {
            var user = await _context.Users
                .Include(u => u.Institution)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            var skills = await _context.UserSkills
                .Where(s => s.UserId == userId)
                .Select(s => new
                {
                    s.Id,
                    s.SkillName,
                    s.SkillLevel
                })
                .ToListAsync();

            var teams = await _context.TeamMembers
                .Where(tm => tm.UserId == userId)
                .Include(tm => tm.Team)
                .Select(tm => new
                {
                    teamId = tm.Team!.Id,
                    teamName = tm.Team!.TeamName,
                    tm.Team.HackathonId,
                    tm.JoinedAt
                })
                .ToListAsync();

            var registrations = await _context.HackathonRegistrations
                .Where(r => r.UserId == userId)
                .Include(r => r.Hackathon)
                .Select(r => new
                {
                    registrationId = r.Id,
                    hackathonId = r.HackathonId,
                    hackathonTitle = r.Hackathon!.Title,
                    r.RegisteredAt,
                    r.Status
                })
                .ToListAsync();

            return Ok(new
            {
                message = "User profile retrieved successfully!",

                profile = new
                {
                    user.Id,
                    user.FullName,
                    user.Email,
                    user.Role,
                    user.CreatedAt,

                    user.InstitutionId,

                    institutionName = user.Institution != null
                        ? user.Institution.Name
                        : null,

                    institutionCity = user.Institution != null
                        ? user.Institution.City
                        : null,

                    institutionCountry = user.Institution != null
                        ? user.Institution.Country
                        : null
                },

                skills,
                teams,
                registrations
            });
        }

        // PUT: api/UserProfile/2
        // Update user profile
        [HttpPut("{userId}")]
        public async Task<IActionResult> UpdateUserProfile(
            int userId,
            [FromBody] UpdateUserProfileRequest request)
        {
            var user = await _context.Users
                .Include(u => u.Institution)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            var email = request.Email.Trim();

            var emailExists = await _context.Users
                .AnyAsync(u => u.Email == email && u.Id != userId);

            if (emailExists)
            {
                return BadRequest(new
                {
                    message = "This email address is already registered."
                });
            }

            user.FullName = request.FullName.Trim();
            user.Email = email;

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "User profile updated successfully!",

                profile = new
                {
                    user.Id,
                    user.FullName,
                    user.Email,
                    user.Role,
                    user.CreatedAt,

                    user.InstitutionId,

                    institutionName = user.Institution != null
                        ? user.Institution.Name
                        : null
                }
            });
        }
    }

    public class UpdateUserProfileRequest
    {
        [Required]
        [StringLength(100)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;
    }
}
