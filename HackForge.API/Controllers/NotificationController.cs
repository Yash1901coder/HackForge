
using HackForge.API.Data;
using HackForge.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class NotificationController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public NotificationController(ApplicationDbContext context)
        {
            _context = context;
        }

        // POST: api/Notification
        // Create a notification
        [HttpPost]
        public async Task<IActionResult> CreateNotification(
            [FromBody] CreateNotificationRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Message))
            {
                return BadRequest(new
                {
                    message = "Notification message is required."
                });
            }

            if (string.IsNullOrWhiteSpace(request.Type))
            {
                return BadRequest(new
                {
                    message = "Notification type is required."
                });
            }

            var user = await _context.Users.FindAsync(request.UserId);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            var notification = new Notification
            {
                UserId = request.UserId,
                Message = request.Message.Trim(),
                Type = request.Type.Trim(),
                IsRead = false,
                CreatedAt = DateTime.UtcNow
            };

            _context.Notifications.Add(notification);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Notification created successfully!",
                notificationId = notification.Id,
                userId = notification.UserId,
                notificationMessage = notification.Message,
                type = notification.Type,
                isRead = notification.IsRead,
                createdAt = notification.CreatedAt
            });
        }

        // GET: api/Notification/user/3
        // Get all notifications for a user
        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetUserNotifications(int userId)
        {
            var userExists = await _context.Users
                .AnyAsync(u => u.Id == userId);

            if (!userExists)
            {
                return NotFound(new
                {
                    message = "User not found."
                });
            }

            var notifications = await _context.Notifications
                .Where(n => n.UserId == userId)
                .OrderByDescending(n => n.CreatedAt)
                .Select(n => new
                {
                    n.Id,
                    n.UserId,
                    n.Message,
                    n.Type,
                    n.IsRead,
                    n.CreatedAt
                })
                .ToListAsync();

            return Ok(notifications);
        }

        // PUT: api/Notification/read/1
        // Mark a notification as read
        [HttpPut("read/{id}")]
        public async Task<IActionResult> MarkAsRead(int id)
        {
            var notification = await _context.Notifications
                .FindAsync(id);

            if (notification == null)
            {
                return NotFound(new
                {
                    message = "Notification not found."
                });
            }

            notification.IsRead = true;

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Notification marked as read successfully!",
                notificationId = notification.Id,
                isRead = notification.IsRead
            });
        }

        // DELETE: api/Notification/1
        // Delete a notification
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteNotification(int id)
        {
            var notification = await _context.Notifications
                .FindAsync(id);

            if (notification == null)
            {
                return NotFound(new
                {
                    message = "Notification not found."
                });
            }

            _context.Notifications.Remove(notification);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Notification deleted successfully!",
                notificationId = id
            });
        }
    }

    public class CreateNotificationRequest
    {
        public int UserId { get; set; }

        public string Message { get; set; } = string.Empty;

        public string Type { get; set; } = "General";
    }
}
