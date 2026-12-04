
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class HackathonRegistrationController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public HackathonRegistrationController(ApplicationDbContext context)
        {
            _context = context;
        }

        // Register participant for a hackathon
        [HttpPost]
        public async Task<IActionResult> Register(
            HackathonRegistrationRequest request)
        {
            var hackathon = await _context.Hackathons
                .FirstOrDefaultAsync(h => h.Id == request.HackathonId);

            if (hackathon == null)
                return NotFound(new
                {
                    message = "Hackathon not found."
                });

            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Id == request.UserId);

            if (user == null)
                return NotFound(new
                {
                    message = "User not found."
                });

            if (hackathon.RegistrationDeadline < DateTime.Now)
                return BadRequest(new
                {
                    message = "Registration deadline has passed."
                });

            var alreadyRegistered = await _context.HackathonRegistrations
                .AnyAsync(r => r.HackathonId == request.HackathonId
                            && r.UserId == request.UserId);

            if (alreadyRegistered)
                return BadRequest(new
                {
                    message = "You are already registered for this hackathon."
                });

            var registration = new HackathonRegistration
            {
                HackathonId = request.HackathonId,
                UserId = request.UserId,
                Status = "Registered"
            };

            _context.HackathonRegistrations.Add(registration);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Successfully registered for the hackathon!",
                registrationId = registration.Id,
                hackathonId = hackathon.Id,
                hackathonTitle = hackathon.Title,
                userId = user.Id,
                participantName = user.FullName,
                status = registration.Status,
                registeredAt = registration.RegisteredAt
            });
        }

        // Get all participants registered for a hackathon
        [HttpGet("hackathon/{hackathonId}")]
        public async Task<IActionResult> GetRegistrations(int hackathonId)
        {
            var hackathonExists = await _context.Hackathons
                .AnyAsync(h => h.Id == hackathonId);

            if (!hackathonExists)
                return NotFound(new
                {
                    message = "Hackathon not found."
                });

            var registrations = await _context.HackathonRegistrations
                .Where(r => r.HackathonId == hackathonId)
                .Select(r => new
                {
                    r.Id,
                    r.UserId,
                    ParticipantName = r.User!.FullName,
                    ParticipantEmail = r.User!.Email,
                    r.Status,
                    r.RegisteredAt
                })
                .ToListAsync();

            return Ok(registrations);
        }

        // Get all hackathons registered by a user
        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetUserRegistrations(int userId)
        {
            var userExists = await _context.Users
                .AnyAsync(u => u.Id == userId);

            if (!userExists)
                return NotFound(new
                {
                    message = "User not found."
                });

            var registrations = await _context.HackathonRegistrations
                .Where(r => r.UserId == userId)
                .Select(r => new
                {
                    r.Id,
                    r.HackathonId,
                    HackathonTitle = r.Hackathon!.Title,
                    r.Status,
                    r.RegisteredAt
                })
                .ToListAsync();

            return Ok(registrations);
        }

        // Cancel hackathon registration
        [HttpDelete("{registrationId}")]
        public async Task<IActionResult> CancelRegistration(int registrationId)
        {
            var registration = await _context.HackathonRegistrations
                .FirstOrDefaultAsync(r => r.Id == registrationId);

            if (registration == null)
                return NotFound(new
                {
                    message = "Registration not found."
                });

            _context.HackathonRegistrations.Remove(registration);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Hackathon registration cancelled successfully!",
                registrationId = registrationId
            });
        }
    }

    public class HackathonRegistrationRequest
    {
        public int HackathonId { get; set; }
        public int UserId { get; set; }
    }
}
