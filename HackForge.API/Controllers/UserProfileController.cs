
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
        [HttpGet("{userId}")]
        public async Task<IActionResult> GetUserProfile(int userId)
        {
            var user = await _context.Users
                .Include(u => u.Institution)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null)
                return NotFound(new { message = "User not found." });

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
                    institutionName = user.Institution?.Name,
                    institutionCity = user.Institution?.City,
                    institutionCountry = user.Institution?.Country
                },
                skills,
                teams,
                registrations
            });
        }

        // PUT: api/UserProfile/2
        [HttpPut("{userId}")]
        public async Task<IActionResult> UpdateUserProfile(
            int userId,
            [FromBody] UpdateUserProfileRequest request)
        {
            var user = await _context.Users
                .Include(u => u.Institution)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null)
                return NotFound(new { message = "User not found." });

            var email = request.Email.Trim();

            var emailExists = await _context.Users
                .AnyAsync(u => u.Email == email && u.Id != userId);

            if (emailExists)
                return BadRequest(new
                {
                    message = "This email address is already registered."
                });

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
                    institutionName = user.Institution?.Name
                }
            });
        }

        // POST: api/UserProfile/2/skills
        [HttpPost("{userId}/skills")]
        public async Task<IActionResult> AddSkill(
            int userId,
            [FromBody] AddUserSkillRequest request)
        {
            var userExists = await _context.Users
                .AnyAsync(u => u.Id == userId);

            if (!userExists)
                return NotFound(new { message = "User not found." });

            var skillName = request.SkillName.Trim();

            if (string.IsNullOrWhiteSpace(skillName))
                return BadRequest(new { message = "Skill name is required." });

            var validLevels = new[]
            {
                "Beginner", "Intermediate", "Advanced"
            };

            if (!validLevels.Contains(request.SkillLevel))
                return BadRequest(new
                {
                    message = "Invalid skill level."
                });

            var duplicate = await _context.UserSkills.AnyAsync(s =>
                s.UserId == userId &&
                s.SkillName.ToLower() == skillName.ToLower());

            if (duplicate)
                return BadRequest(new
                {
                    message = "This skill already exists in your profile."
                });

            var skill = new UserSkill
            {
                UserId = userId,
                SkillName = skillName,
                SkillLevel = request.SkillLevel,
                CreatedAt = DateTime.UtcNow
            };

            _context.UserSkills.Add(skill);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Skill added successfully!",
                skill = new
                {
                    skill.Id,
                    skill.UserId,
                    skill.SkillName,
                    skill.SkillLevel,
                    skill.CreatedAt
                }
            });
        }

        // DELETE: api/UserProfile/2/skills/1
        [HttpDelete("{userId}/skills/{skillId}")]
        public async Task<IActionResult> DeleteSkill(
            int userId,
            int skillId)
        {
            var skill = await _context.UserSkills
                .FirstOrDefaultAsync(s =>
                    s.Id == skillId && s.UserId == userId);

            if (skill == null)
                return NotFound(new
                {
                    message = "Skill not found."
                });

            _context.UserSkills.Remove(skill);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Skill deleted successfully!"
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

    public class AddUserSkillRequest
    {
        [Required]
        [StringLength(100)]
        public string SkillName { get; set; } = string.Empty;

        [Required]
        public string SkillLevel { get; set; } = "Beginner";
    }
}
