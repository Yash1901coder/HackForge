
using System;
using System.ComponentModel.DataAnnotations;

namespace HackForge.API.Models
{
    public class HackathonRegistration
    {
        public int Id { get; set; }

        [Required]
        public int HackathonId { get; set; }

        public Hackathon? Hackathon { get; set; }

        [Required]
        public int UserId { get; set; }

        public User? User { get; set; }

        public DateTime RegisteredAt { get; set; } = DateTime.UtcNow;

        public string Status { get; set; } = "Registered";
    }
}
