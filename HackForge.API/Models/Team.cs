
using System.ComponentModel.DataAnnotations;

namespace HackForge.API.Models
{
    public class Team
    {
        public int Id { get; set; }

        [Required]
        [StringLength(100)]
        public string TeamName { get; set; } = string.Empty;

        public string Description { get; set; } = string.Empty;

        // Hackathon this team belongs to
        public int HackathonId { get; set; }
        public Hackathon? Hackathon { get; set; }

        // User who created the team
        public int LeaderId { get; set; }
        public User? Leader { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
