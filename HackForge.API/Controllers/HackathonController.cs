
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class HackathonController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public HackathonController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/Hackathon
        // Get all hackathons with pagination
        [HttpGet]
        public async Task<IActionResult> GetAllHackathons(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 5)
        {
            if (page < 1 || pageSize < 1)
            {
                return BadRequest(new
                {
                    message = "Page and pageSize must be greater than 0."
                });
            }

            if (pageSize > 50)
            {
                return BadRequest(new
                {
                    message = "Page size cannot be greater than 50."
                });
            }

            var totalHackathons = await _context.Hackathons.CountAsync();

            var hackathons = await _context.Hackathons
                .OrderBy(h => h.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return Ok(new
            {
                currentPage = page,
                pageSize = pageSize,
                totalHackathons = totalHackathons,
                totalPages = (int)Math.Ceiling(
                    totalHackathons / (double)pageSize),
                data = hackathons
            });
        }

        // GET: api/Hackathon/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetHackathonById(int id)
        {
            var hackathon = await _context.Hackathons.FindAsync(id);

            if (hackathon == null)
            {
                return NotFound(new
                {
                    message = "Hackathon not found."
                });
            }

            return Ok(hackathon);
        }

        // POST: api/Hackathon
        // Only Admin can create hackathons
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> CreateHackathon(Hackathon hackathon)
        {
            if (hackathon.StartDate >= hackathon.EndDate)
            {
                return BadRequest(new
                {
                    message = "End date must be after start date."
                });
            }

            _context.Hackathons.Add(hackathon);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Hackathon created successfully!",
                hackathonId = hackathon.Id,
                title = hackathon.Title
            });
        }

        // DELETE: api/Hackathon/5
        // Only Admin can delete hackathons
        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteHackathon(int id)
        {
            var hackathon = await _context.Hackathons
                .FindAsync(id);

            if (hackathon == null)
            {
                return NotFound(new
                {
                    message = "Hackathon not found."
                });
            }

            // Prevent deletion if teams exist
            bool hasTeams = await _context.Teams
                .AnyAsync(t => t.HackathonId == id);

            if (hasTeams)
            {
                return BadRequest(new
                {
                    message = "Cannot delete this hackathon because teams are associated with it."
                });
            }

            // Prevent deletion if registrations exist
            bool hasRegistrations = await _context.HackathonRegistrations
                .AnyAsync(r => r.HackathonId == id);

            if (hasRegistrations)
            {
                return BadRequest(new
                {
                    message = "Cannot delete this hackathon because participants are registered."
                });
            }

            _context.Hackathons.Remove(hackathon);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Hackathon deleted successfully!",
                hackathonId = id
            });
        }

        // GET: api/Hackathon/search
        // Search hackathons by title
        [HttpGet("search")]
        public async Task<IActionResult> SearchHackathons(
            [FromQuery] string? title)
        {
            if (string.IsNullOrWhiteSpace(title))
            {
                return BadRequest(new
                {
                    message = "Please enter a hackathon title to search."
                });
            }

            var hackathons = await _context.Hackathons
                .Where(h => h.Title.Contains(title))
                .ToListAsync();

            return Ok(hackathons);
        }

        // GET: api/Hackathon/filter
        // Filter hackathons by mode, location and status
        [HttpGet("filter")]
        public async Task<IActionResult> FilterHackathons(
            [FromQuery] string? mode,
            [FromQuery] string? location,
            [FromQuery] string? status)
        {
            var query = _context.Hackathons.AsQueryable();

            if (!string.IsNullOrWhiteSpace(mode))
            {
                query = query.Where(h => h.Mode == mode);
            }

            if (!string.IsNullOrWhiteSpace(location))
            {
                query = query.Where(h => h.Location.Contains(location));
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                query = query.Where(h => h.Status == status);
            }

            var hackathons = await query.ToListAsync();

            return Ok(hackathons);
        }
    }
}
