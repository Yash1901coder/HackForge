
using System.ComponentModel.DataAnnotations;

namespace HackForge.API.Models
{
    public class TeamMember
    {
        public int Id { get; set; }

        // Team information
        public int TeamId { get; set; }
        public Team? Team { get; set; }

        // Participant information
        public int UserId { get; set; }
        public User? User { get; set; }

        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    }
}
