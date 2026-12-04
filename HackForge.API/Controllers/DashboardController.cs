
using HackForge.API.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DashboardController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public DashboardController(ApplicationDbContext context)
        {
            _context = context;
        }

        // Get dashboard statistics
        [HttpGet("summary")]
        public async Task<IActionResult> GetDashboardSummary()
        {
            var totalUsers = await _context.Users.CountAsync();

            var totalHackathons = await _context.Hackathons.CountAsync();

            var totalTeams = await _context.Teams.CountAsync();

            var totalRegistrations = await _context.HackathonRegistrations
                .CountAsync();

            var totalParticipants = await _context.HackathonRegistrations
                .Select(r => r.UserId)
                .Distinct()
                .CountAsync();

            return Ok(new
            {
                message = "Dashboard statistics retrieved successfully!",

                totalUsers = totalUsers,

                totalHackathons = totalHackathons,

                totalTeams = totalTeams,

                totalParticipants = totalParticipants,

                totalRegistrations = totalRegistrations
            });
        }
    }
}
