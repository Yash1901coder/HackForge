
using HackForge.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

namespace HackForge.API.Hubs
{
    [Authorize]
    public class ChatHub : Hub
    {
        private readonly ApplicationDbContext _context;

        public ChatHub(ApplicationDbContext context)
        {
            _context = context;
        }

        // Join a team's chat room
        public async Task JoinTeamChat(int teamId)
        {
            var userId = GetCurrentUserId();

            var isLeader = await _context.Teams.AnyAsync(t =>
                t.Id == teamId && t.LeaderId == userId);

            var isMember = await _context.TeamMembers.AnyAsync(tm =>
                tm.TeamId == teamId && tm.UserId == userId);

            if (!isLeader && !isMember)
            {
                throw new HubException(
                    "You are not authorized to join this team's chat.");
            }

            await Groups.AddToGroupAsync(
                Context.ConnectionId,
                $"team-{teamId}");
        }

        // Send a message to the team's chat room
        public async Task SendMessage(int teamId, string message)
        {
            var userId = GetCurrentUserId();

            var isLeader = await _context.Teams.AnyAsync(t =>
                t.Id == teamId && t.LeaderId == userId);

            var isMember = await _context.TeamMembers.AnyAsync(tm =>
                tm.TeamId == teamId && tm.UserId == userId);

            if (!isLeader && !isMember)
            {
                throw new HubException(
                    "You are not authorized to send messages in this team.");
            }

            if (string.IsNullOrWhiteSpace(message))
            {
                throw new HubException("Message cannot be empty.");
            }

            if (message.Length > 2000)
            {
                throw new HubException(
                    "Message cannot exceed 2000 characters.");
            }

            await Clients.Group($"team-{teamId}")
                .SendAsync("ReceiveMessage", new
                {
                    teamId,
                    userId,
                    senderName = Context.User?.Identity?.Name ?? "User",
                    message = message.Trim(),
                    sentAt = DateTime.UtcNow
                });
        }

        private int GetCurrentUserId()
        {
            var userId = Context.User?
                .FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (!int.TryParse(userId, out var parsedUserId))
            {
                throw new HubException("Invalid user authentication.");
            }

            return parsedUserId;
        }
    }
}
