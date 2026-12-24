
namespace HackForge.API.Models
{
    public class User
    {
        public int Id { get; set; }

        public string FullName { get; set; } = string.Empty;

        public string Email { get; set; } = string.Empty;

        public string Password { get; set; } = string.Empty;

        public string Role { get; set; } = "Participant";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Email verification status
        public bool IsEmailVerified { get; set; } = false;

        public bool IsInstitutionVerified { get; set; } = false;

        // Institution relationship
        public int? InstitutionId { get; set; }

        public Institution? Institution { get; set; }
    }
}
