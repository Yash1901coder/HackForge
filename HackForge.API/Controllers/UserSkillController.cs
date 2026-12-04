
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class UserSkillController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public UserSkillController(ApplicationDbContext context)
        {
            _context = context;
        }

        // POST: api/UserSkill
        // Add a skill for a user
        [HttpPost]
        public async Task<IActionResult> AddSkill(UserSkill skill)
        {
            var userExists = await _context.Users
                .AnyAsync(u => u.Id == skill.UserId);

            if (!userExists)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            if (string.IsNullOrWhiteSpace(skill.SkillName))
            {
                return BadRequest(new
                {
                    message = "Skill name is required."
                });
            }

            var validLevels = new[]
            {
                "Beginner",
                "Intermediate",
                "Advanced"
            };

            if (!validLevels.Contains(skill.SkillLevel))
            {
                return BadRequest(new
                {
                    message = "Skill level must be Beginner, Intermediate, or Advanced."
                });
            }

            var duplicateSkill = await _context.UserSkills
                .AnyAsync(us =>
                    us.UserId == skill.UserId &&
                    us.SkillName.ToLower() == skill.SkillName.Trim().ToLower());

            if (duplicateSkill)
            {
                return BadRequest(new
                {
                    message = "This user has already added this skill."
                });
            }

            skill.Id = 0;
            skill.SkillName = skill.SkillName.Trim();
            skill.CreatedAt = DateTime.UtcNow;
            skill.User = null;

            _context.UserSkills.Add(skill);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Skill added successfully!",
                skillId = skill.Id,
                userId = skill.UserId,
                skillName = skill.SkillName,
                skillLevel = skill.SkillLevel
            });
        }

        // GET: api/UserSkill/user/3
        // Get all skills of a user
        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetUserSkills(int userId)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            var skills = await _context.UserSkills
                .Where(us => us.UserId == userId)
                .Select(us => new
                {
                    us.Id,
                    us.SkillName,
                    us.SkillLevel,
                    us.CreatedAt
                })
                .ToListAsync();

            return Ok(new
            {
                userId = user.Id,
                userName = user.FullName,
                skills
            });
        }

        // DELETE: api/UserSkill/1
        // Delete a skill
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteSkill(int id)
        {
            var skill = await _context.UserSkills
                .FirstOrDefaultAsync(us => us.Id == id);

            if (skill == null)
            {
                return NotFound(new
                {
                    message = "Skill not found."
                });
            }

            _context.UserSkills.Remove(skill);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Skill deleted successfully!"
            });
        }
    }
}
