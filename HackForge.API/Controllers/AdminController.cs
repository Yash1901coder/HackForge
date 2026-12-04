
using HackForge.API.Data;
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

        // GET: api/Admin/dashboard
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

        // GET: api/Admin/users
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
                    u.CreatedAt
                })
                .ToListAsync();

            return Ok(users);
        }

        // GET: api/Admin/hackathons
        [HttpGet("hackathons")]
        public async Task<IActionResult> GetHackathons()
        {
            var hackathons = await _context.Hackathons.ToListAsync();

            return Ok(hackathons);
        }

        // GET: api/Admin/teams
        [HttpGet("teams")]
        public async Task<IActionResult> GetTeams()
        {
            var teams = await _context.Teams.ToListAsync();

            return Ok(teams);
        }
    }
}
