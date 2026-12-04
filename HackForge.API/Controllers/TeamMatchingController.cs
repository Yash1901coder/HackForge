
using HackForge.API.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TeamMatchingController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TeamMatchingController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/TeamMatching/recommendations/3
        // Find suitable teammates based on skills
        [HttpGet("recommendations/{userId}")]
        public async Task<IActionResult> GetRecommendations(int userId)
        {
            // Check whether the user exists
            var userExists = await _context.Users
                .AnyAsync(u => u.Id == userId);

            if (!userExists)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            // Get the selected user's skills
            var userSkills = await _context.UserSkills
                .Where(s => s.UserId == userId)
                .ToListAsync();

            if (!userSkills.Any())
            {
                return BadRequest(new
                {
                    message = "Please add skills to your profile before finding teammates."
                });
            }

            var currentSkillNames = userSkills
                .Select(s => s.SkillName.Trim().ToLower())
                .ToHashSet();

            // Get all other participants who have skills
            var otherUsers = await _context.Users
                .Where(u => u.Id != userId)
                .Select(u => new
                {
                    u.Id,
                    u.FullName
                })
                .ToListAsync();

            var allOtherSkills = await _context.UserSkills
                .Where(s => s.UserId != userId)
                .ToListAsync();

            var recommendations = new List<object>();

            foreach (var candidate in otherUsers)
            {
                var candidateSkills = allOtherSkills
                    .Where(s => s.UserId == candidate.Id)
                    .ToList();

                if (!candidateSkills.Any())
                {
                    continue;
                }

                var candidateSkillNames = candidateSkills
                    .Select(s => s.SkillName.Trim().ToLower())
                    .ToHashSet();

                // Skills both participants have
                var sharedSkills = candidateSkillNames
                    .Intersect(currentSkillNames)
                    .ToList();

                // Skills the candidate can contribute
                var complementarySkills = candidateSkillNames
                    .Except(currentSkillNames)
                    .ToList();

                // Calculate compatibility score
                int totalUniqueSkills = currentSkillNames
                    .Union(candidateSkillNames)
                    .Count();

                int score = totalUniqueSkills == 0
                    ? 0
                    : (int)Math.Round(
                        (sharedSkills.Count * 2.0 +
                         complementarySkills.Count) /
                        (totalUniqueSkills * 2.0) * 100);

                recommendations.Add(new
                {
                    userId = candidate.Id,
                    fullName = candidate.FullName,
                    compatibilityScore = score,
                    sharedSkills,
                    complementarySkills
                });
            }

            var sortedRecommendations = recommendations
                .OrderByDescending(r =>
                    (int)r.GetType()
                        .GetProperty("compatibilityScore")!
                        .GetValue(r)!)
                .ToList();

            return Ok(new
            {
                message = "Team recommendations generated successfully!",
                participantId = userId,
                participantSkills = userSkills.Select(s => new
                {
                    s.SkillName,
                    s.SkillLevel
                }),
                recommendations = sortedRecommendations
            });
        }
    }
}
