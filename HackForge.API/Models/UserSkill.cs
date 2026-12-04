
using System.ComponentModel.DataAnnotations;

namespace HackForge.API.Models
{
    public class UserSkill
    {
        public int Id { get; set; }

        // Participant who owns this skill
        public int UserId { get; set; }

        public User? User { get; set; }

        // Name of the skill
        [Required]
        [StringLength(100)]
        public string SkillName { get; set; } = string.Empty;

        // Skill level: Beginner, Intermediate, Advanced
        [Required]
        public string SkillLevel { get; set; } = "Beginner";

        // Date when the skill was added
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
