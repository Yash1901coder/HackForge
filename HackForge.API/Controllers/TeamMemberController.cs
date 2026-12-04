
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TeamMemberController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TeamMemberController(ApplicationDbContext context)
        {
            _context = context;
        }

        // POST: api/TeamMember/join
        // Join an existing team
        [HttpPost("join")]
        public async Task<IActionResult> JoinTeam(JoinTeamRequest request)
        {
            // Check whether the team exists
            var team = await _context.Teams
                .Include(t => t.Hackathon)
                .FirstOrDefaultAsync(t => t.Id == request.TeamId);

            if (team == null)
            {
                return NotFound(new
                {
                    message = "Team not found."
                });
            }

            // Check whether the user exists
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Id == request.UserId);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            // Team leader is already part of the team
            if (team.LeaderId == request.UserId)
            {
                return BadRequest(new
                {
                    message = "The team leader is already part of this team."
                });
            }

            // Check whether the user has already joined
            var alreadyJoined = await _context.TeamMembers
                .AnyAsync(tm =>
                    tm.TeamId == request.TeamId &&
                    tm.UserId == request.UserId);

            if (alreadyJoined)
            {
                return BadRequest(new
                {
                    message = "You are already a member of this team."
                });
            }

            // Count existing members
            int currentMembers = await _context.TeamMembers
                .CountAsync(tm => tm.TeamId == request.TeamId);

            // Count the leader if they are not in TeamMembers
            bool leaderIsMember = await _context.TeamMembers
                .AnyAsync(tm =>
                    tm.TeamId == request.TeamId &&
                    tm.UserId == team.LeaderId);

            if (!leaderIsMember)
            {
                currentMembers++;
            }

            // Check maximum team size
            if (currentMembers >= team.Hackathon!.MaxTeamSize)
            {
                return BadRequest(new
                {
                    message = "This team has reached its maximum size."
                });
            }

            // Add the new team member
            var teamMember = new TeamMember
            {
                TeamId = request.TeamId,
                UserId = request.UserId
            };

            _context.TeamMembers.Add(teamMember);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "You have successfully joined the team!",
                teamId = request.TeamId,
                teamName = team.TeamName,
                userId = request.UserId,
                userName = user.FullName
            });
        }

        // GET: api/TeamMember/team/1
        // Get all members of a team
        [HttpGet("team/{teamId}")]
        public async Task<IActionResult> GetTeamMembers(int teamId)
        {
            // Check whether the team exists
            var team = await _context.Teams
                .Include(t => t.Leader)
                .FirstOrDefaultAsync(t => t.Id == teamId);

            if (team == null)
            {
                return NotFound(new
                {
                    message = "Team not found."
                });
            }

            // Get all team members
            var members = await _context.TeamMembers
                .Where(tm => tm.TeamId == teamId)
                .Select(tm => new
                {
                    tm.Id,
                    tm.UserId,
                    MemberName = tm.User!.FullName,
                    MemberEmail = tm.User!.Email,
                    tm.JoinedAt
                })
                .ToListAsync();

            return Ok(new
            {
                teamId = team.Id,
                teamName = team.TeamName,
                leaderId = team.LeaderId,
                leaderName = team.Leader!.FullName,
                members
            });
        }
    }

    // Request model for joining a team
    public class JoinTeamRequest
    {
        public int TeamId { get; set; }

        public int UserId { get; set; }
    }
}
