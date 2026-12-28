
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TeamController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TeamController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/Team
        [HttpGet]
        public async Task<IActionResult> GetAllTeams()
        {
            var teams = await _context.Teams
                .Select(t => new
                {
                    t.Id,
                    t.TeamName,
                    t.Description,
                    t.HackathonId,
                    HackathonTitle = t.Hackathon!.Title,
                    t.LeaderId,
                    LeaderName = t.Leader!.FullName,
                    t.CreatedAt
                })
                .ToListAsync();

            return Ok(teams);
        }

        // GET: api/Team/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetTeamById(int id)
        {
            var team = await _context.Teams
                .Where(t => t.Id == id)
                .Select(t => new
                {
                    t.Id,
                    t.TeamName,
                    t.Description,
                    t.HackathonId,
                    HackathonTitle = t.Hackathon!.Title,
                    t.LeaderId,
                    LeaderName = t.Leader!.FullName,
                    LeaderEmail = t.Leader!.Email,
                    t.CreatedAt
                })
                .FirstOrDefaultAsync();

            if (team == null)
            {
                return NotFound(new
                {
                    message = "Team not found."
                });
            }

            return Ok(team);
        }

        // POST: api/Team
        [HttpPost]
        public async Task<IActionResult> CreateTeam(Team team)
        {
            var hackathonExists = await _context.Hackathons
                .AnyAsync(h => h.Id == team.HackathonId);

            if (!hackathonExists)
            {
                return BadRequest(new
                {
                    message = "Hackathon not found."
                });
            }

            var leaderExists = await _context.Users
                .AnyAsync(u => u.Id == team.LeaderId);

            if (!leaderExists)
            {
                return BadRequest(new
                {
                    message = "Team leader not found."
                });
            }

            team.Id = 0;
            team.Hackathon = null;
            team.Leader = null;

            using var transaction =
                await _context.Database.BeginTransactionAsync();

            _context.Teams.Add(team);

            await _context.SaveChangesAsync();

            // Automatically add team leader as a team member
            var teamMember = new TeamMember
            {
                TeamId = team.Id,
                UserId = team.LeaderId,
                JoinedAt = DateTime.UtcNow
            };

            _context.TeamMembers.Add(teamMember);

            await _context.SaveChangesAsync();

            await transaction.CommitAsync();

            return Ok(new
            {
                message = "Team created successfully!",
                teamId = team.Id,
                teamName = team.TeamName,
                leaderAddedAsMember = true
            });
        }
    }
}
