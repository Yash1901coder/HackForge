
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public AdminController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ==========================================
        // ADMIN DASHBOARD
        // GET: api/Admin/dashboard
        // ==========================================

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            var result = new
            {
                totalUsers = await _context.Users.CountAsync(),
                totalHackathons = await _context.Hackathons.CountAsync(),
                totalTeams = await _context.Teams.CountAsync(),
                totalRegistrations = await _context.HackathonRegistrations.CountAsync()
            };

            return Ok(new
            {
                message = "Admin dashboard retrieved successfully!",
                statistics = result
            });
        }

        // ==========================================
        // GET ALL USERS
        // GET: api/Admin/users
        // ==========================================

        [HttpGet("users")]
        public async Task<IActionResult> GetUsers()
        {
            var users = await _context.Users
                .Select(u => new
                {
                    u.Id,
                    u.FullName,
                    u.Email,
                    u.Role,
                    u.InstitutionId,
                    u.IsInstitutionVerified,
                    u.CreatedAt
                })
                .ToListAsync();

            return Ok(users);
        }

        // ==========================================
        // GET ALL HACKATHONS
        // GET: api/Admin/hackathons
        // ==========================================

        [HttpGet("hackathons")]
        public async Task<IActionResult> GetHackathons()
        {
            var hackathons = await _context.Hackathons.ToListAsync();
            return Ok(hackathons);
        }

        // ==========================================
        // GET ALL TEAMS
        // GET: api/Admin/teams
        // ==========================================

        [HttpGet("teams")]
        public async Task<IActionResult> GetTeams()
        {
            var teams = await _context.Teams.ToListAsync();
            return Ok(teams);
        }

        // ==========================================
        // UPDATE USER
        // PUT: api/Admin/users/{id}
        // ==========================================

        [HttpPut("users/{id}")]
        public async Task<IActionResult> UpdateUser(
            int id,
            UpdateUserRequest request)
        {
            var user = await _context.Users.FindAsync(id);

            if (user == null)
                return NotFound(new
                {
                    message = "User not found."
                });

            if (string.IsNullOrWhiteSpace(request.FullName) ||
                string.IsNullOrWhiteSpace(request.Email))
            {
                return BadRequest(new
                {
                    message = "Name and email are required."
                });
            }

            if (request.Role != "Admin" &&
                request.Role != "Participant")
            {
                return BadRequest(new
                {
                    message = "Role must be Admin or Participant."
                });
            }

            var email = request.Email.Trim();

            var emailExists = await _context.Users.AnyAsync(u =>
                u.Id != id &&
                u.Email.ToLower() == email.ToLower());

            if (emailExists)
                return Conflict(new
                {
                    message = "This email is already registered."
                });

            user.FullName = request.FullName.Trim();
            user.Email = email;
            user.Role = request.Role;

            if (request.Role != "Participant")
            {
                user.InstitutionId = null;
                user.IsInstitutionVerified = false;
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "User updated successfully!",
                user = new
                {
                    user.Id,
                    user.FullName,
                    user.Email,
                    user.Role,
                    user.InstitutionId,
                    user.CreatedAt
                }
            });
        }

        // ==========================================
        // ASSIGN INSTITUTION ADMIN
        // PUT: api/Admin/users/{id}/assign-institution-admin
        // ==========================================

        [HttpPut("users/{id}/assign-institution-admin")]
        public async Task<IActionResult> AssignInstitutionAdmin(
            int id,
            AssignInstitutionAdminRequest request)
        {
            var user = await _context.Users.FindAsync(id);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            if (user.Role == "Admin")
            {
                return BadRequest(new
                {
                    message = "An existing Admin account cannot be assigned as an Institution Admin."
                });
            }

            var institution = await _context.Institutions
                .FirstOrDefaultAsync(i =>
                    i.Id == request.InstitutionId &&
                    i.IsApproved);

            if (institution == null)
            {
                return BadRequest(new
                {
                    message = "Approved institution not found."
                });
            }

            user.Role = "InstitutionAdmin";
            user.InstitutionId = institution.Id;
            user.IsInstitutionVerified = false;

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Institution Admin assigned successfully!",
                user = new
                {
                    user.Id,
                    user.FullName,
                    user.Email,
                    user.Role,
                    user.InstitutionId,
                    institutionName = institution.Name,
                    user.IsInstitutionVerified
                }
            });
        }

        // ==========================================
        // DELETE USER
        // DELETE: api/Admin/users/{id}
        // ==========================================

        [HttpDelete("users/{id}")]
        public async Task<IActionResult> DeleteUser(int id)
        {
            var user = await _context.Users.FindAsync(id);

            if (user == null)
                return NotFound(new
                {
                    message = "User not found."
                });

            var leadsTeam = await _context.Teams
                .AnyAsync(t => t.LeaderId == id);

            var isTeamMember = await _context.TeamMembers
                .AnyAsync(tm => tm.UserId == id);

            if (leadsTeam || isTeamMember)
            {
                return Conflict(new
                {
                    message = "This user leads or belongs to a team. Remove or transfer team responsibilities before deleting this user."
                });
            }

            var registrations = await _context.HackathonRegistrations
                .Where(r => r.UserId == id)
                .ToListAsync();

            var skills = await _context.UserSkills
                .Where(s => s.UserId == id)
                .ToListAsync();

            var notifications = await _context.Notifications
                .Where(n => n.UserId == id)
                .ToListAsync();

            _context.HackathonRegistrations.RemoveRange(registrations);
            _context.UserSkills.RemoveRange(skills);
            _context.Notifications.RemoveRange(notifications);
            _context.Users.Remove(user);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "User deleted successfully!"
            });
        }

        // ==========================================
        // UPDATE TEAM
        // PUT: api/Admin/teams/{id}
        // ==========================================

        [HttpPut("teams/{id}")]
        public async Task<IActionResult> UpdateTeam(
            int id,
            UpdateTeamRequest request)
        {
            var team = await _context.Teams.FindAsync(id);

            if (team == null)
                return NotFound(new
                {
                    message = "Team not found."
                });

            if (string.IsNullOrWhiteSpace(request.TeamName))
                return BadRequest(new
                {
                    message = "Team name is required."
                });

            if (request.TeamName.Trim().Length > 100)
                return BadRequest(new
                {
                    message = "Team name cannot exceed 100 characters."
                });

            var hackathonExists = await _context.Hackathons
                .AnyAsync(h => h.Id == request.HackathonId);

            if (!hackathonExists)
                return BadRequest(new
                {
                    message = "Selected hackathon does not exist."
                });

            team.TeamName = request.TeamName.Trim();
            team.Description = request.Description?.Trim() ?? string.Empty;
            team.HackathonId = request.HackathonId;

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Team updated successfully!",
                team
            });
        }

        // ==========================================
        // DELETE TEAM
        // DELETE: api/Admin/teams/{id}
        // ==========================================

        [HttpDelete("teams/{id}")]
        public async Task<IActionResult> DeleteTeam(int id)
        {
            var team = await _context.Teams.FindAsync(id);

            if (team == null)
                return NotFound(new
                {
                    message = "Team not found."
                });

            var members = await _context.TeamMembers
                .Where(tm => tm.TeamId == id)
                .ToListAsync();

            _context.TeamMembers.RemoveRange(members);
            _context.Teams.Remove(team);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Team and its memberships deleted successfully!"
            });
        }

        // ==========================================
        // UPDATE HACKATHON
        // PUT: api/Admin/hackathons/{id}
        // ==========================================

        [HttpPut("hackathons/{id}")]
        public async Task<IActionResult> UpdateHackathon(
            int id,
            UpdateHackathonRequest request)
        {
            var hackathon = await _context.Hackathons.FindAsync(id);

            if (hackathon == null)
                return NotFound(new
                {
                    message = "Hackathon not found."
                });

            if (string.IsNullOrWhiteSpace(request.Title) ||
                string.IsNullOrWhiteSpace(request.Description) ||
                string.IsNullOrWhiteSpace(request.Theme))
            {
                return BadRequest(new
                {
                    message = "Title, description and theme are required."
                });
            }

            if (request.Title.Trim().Length > 150)
                return BadRequest(new
                {
                    message = "Title cannot exceed 150 characters."
                });

            if (request.EndDate <= request.StartDate)
                return BadRequest(new
                {
                    message = "End date must be after start date."
                });

            if (request.RegistrationDeadline > request.StartDate)
                return BadRequest(new
                {
                    message = "Registration deadline must not be after the start date."
                });

            if (request.MaxTeamSize < 1)
                return BadRequest(new
                {
                    message = "Maximum team size must be at least 1."
                });

            hackathon.Title = request.Title.Trim();
            hackathon.Description = request.Description.Trim();
            hackathon.Theme = request.Theme.Trim();
            hackathon.StartDate = request.StartDate;
            hackathon.EndDate = request.EndDate;
            hackathon.RegistrationDeadline = request.RegistrationDeadline;
            hackathon.Location = request.Location?.Trim() ?? string.Empty;
            hackathon.Mode = request.Mode?.Trim() ?? "Online";
            hackathon.MaxTeamSize = request.MaxTeamSize;
            hackathon.Status = request.Status?.Trim() ?? "Upcoming";

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Hackathon updated successfully!",
                hackathon
            });
        }

        // ==========================================
        // DELETE HACKATHON
        // DELETE: api/Admin/hackathons/{id}
        // ==========================================

        [HttpDelete("hackathons/{id}")]
        public async Task<IActionResult> DeleteHackathon(int id)
        {
            var hackathon = await _context.Hackathons.FindAsync(id);

            if (hackathon == null)
                return NotFound(new
                {
                    message = "Hackathon not found."
                });

            var teams = await _context.Teams
                .Where(t => t.HackathonId == id)
                .ToListAsync();

            var teamIds = teams.Select(t => t.Id).ToList();

            var members = await _context.TeamMembers
                .Where(tm => teamIds.Contains(tm.TeamId))
                .ToListAsync();

            var registrations = await _context.HackathonRegistrations
                .Where(r => r.HackathonId == id)
                .ToListAsync();

            _context.TeamMembers.RemoveRange(members);
            _context.HackathonRegistrations.RemoveRange(registrations);
            _context.Teams.RemoveRange(teams);
            _context.Hackathons.Remove(hackathon);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Hackathon, its teams, memberships and registrations deleted successfully!"
            });
        }
    }

    // ==========================================
    // REQUEST MODELS
    // ==========================================

    public class UpdateUserRequest
    {
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = "Participant";
    }

    public class AssignInstitutionAdminRequest
    {
        public int InstitutionId { get; set; }
    }

    public class UpdateTeamRequest
    {
        public string TeamName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int HackathonId { get; set; }
    }

    public class UpdateHackathonRequest
    {
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string Theme { get; set; } = string.Empty;
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public DateTime RegistrationDeadline { get; set; }
        public string? Location { get; set; }
        public string? Mode { get; set; }
        public int MaxTeamSize { get; set; }
        public string? Status { get; set; }
    }
}
