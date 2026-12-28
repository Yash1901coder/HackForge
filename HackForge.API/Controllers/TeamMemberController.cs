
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
        public async Task<IActionResult> JoinTeam(
            [FromBody] JoinTeamRequest request)
        {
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

            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Id == request.UserId);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            if (team.LeaderId == request.UserId)
            {
                return BadRequest(new
                {
                    message = "The team leader is already part of this team."
                });
            }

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

            int currentMembers = await _context.TeamMembers
                .CountAsync(tm => tm.TeamId == request.TeamId);

            bool leaderIsMember = await _context.TeamMembers
                .AnyAsync(tm =>
                    tm.TeamId == request.TeamId &&
                    tm.UserId == team.LeaderId);

            if (!leaderIsMember)
            {
                currentMembers++;
            }

            if (team.Hackathon == null)
            {
                return BadRequest(new
                {
                    message = "The hackathon associated with this team was not found."
                });
            }

            if (currentMembers >= team.Hackathon.MaxTeamSize)
            {
                return BadRequest(new
                {
                    message = "This team has reached its maximum size."
                });
            }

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
        // Get team leader and all team members
        [HttpGet("team/{teamId}")]
        public async Task<IActionResult> GetTeamMembers(int teamId)
        {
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

            var members = await _context.TeamMembers
                .Where(tm => tm.TeamId == teamId)
                .Select(tm => new
                {
                    Id = tm.Id,
                    UserId = tm.UserId,
                    MemberName = tm.User!.FullName,
                    MemberEmail = tm.User!.Email,
                    tm.JoinedAt,
                    Role = "Member"
                })
                .ToListAsync();

            // Add team leader if not already present
            if (!members.Any(m => m.UserId == team.LeaderId))
            {
                members.Insert(0, new
                {
                    Id = 0,
                    UserId = team.LeaderId,
                    MemberName = team.Leader!.FullName,
                    MemberEmail = team.Leader.Email,
                    JoinedAt = DateTime.UtcNow,
                    Role = "Leader"
                });
            }

            return Ok(new
            {
                teamId = team.Id,
                teamName = team.TeamName,
                leaderId = team.LeaderId,
                leaderName = team.Leader!.FullName,
                members
            });
        }

        // DELETE: api/TeamMember/team/1/members/3
        // Only the team leader can remove a member
        [Authorize]
        [HttpDelete("team/{teamId}/members/{userId}")]
        public async Task<IActionResult> RemoveTeamMember(
            int teamId,
            int userId)
        {
            var loggedInUserId = User.FindFirstValue(
                ClaimTypes.NameIdentifier);

            if (!int.TryParse(loggedInUserId, out int currentUserId))
            {
                return Unauthorized(new
                {
                    message = "Unable to identify the logged-in user."
                });
            }

            var team = await _context.Teams
                .FirstOrDefaultAsync(t => t.Id == teamId);

            if (team == null)
            {
                return NotFound(new
                {
                    message = "Team not found."
                });
            }

            if (team.LeaderId != currentUserId)
            {
                return StatusCode(403, new
                {
                    message = "Only the team leader can remove team members."
                });
            }

            if (userId == team.LeaderId)
            {
                return BadRequest(new
                {
                    message = "The team leader cannot remove themselves."
                });
            }

            var member = await _context.TeamMembers
                .FirstOrDefaultAsync(tm =>
                    tm.TeamId == teamId &&
                    tm.UserId == userId);

            if (member == null)
            {
                return NotFound(new
                {
                    message = "This user is not a member of the selected team."
                });
            }

            _context.TeamMembers.Remove(member);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Team member removed successfully!",
                teamId = teamId,
                removedUserId = userId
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
