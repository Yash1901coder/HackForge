
using System.ComponentModel.DataAnnotations;

namespace HackForge.API.Models
{
    public class Hackathon
    {
        public int Id { get; set; }

        [Required]
        [StringLength(150)]
        public string Title { get; set; } = string.Empty;

        [Required]
        public string Description { get; set; } = string.Empty;

        [Required]
        public string Theme { get; set; } = string.Empty;

        public DateTime StartDate { get; set; }

        public DateTime EndDate { get; set; }

        public DateTime RegistrationDeadline { get; set; }

        public string Location { get; set; } = string.Empty;

        public string Mode { get; set; } = "Online";

        public int MaxTeamSize { get; set; } = 4;

        public string Status { get; set; } = "Upcoming";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
