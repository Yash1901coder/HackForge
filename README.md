# 🚀 HackForge – Hackathon Management & Team Matching Platform

HackForge is a web-based hackathon management platform developed using **ASP.NET Core Web API, C#, SQL Server, HTML5, CSS3, and JavaScript**.

The platform helps participants discover hackathons, register for events, create or join teams, manage their profiles, and find potential teammates through skill-based matching.

## 🌐 Live Demo

- **Live Application:** http://hackforge-yash.flyasp.net/
- **GitHub Repository:** https://github.com/Yash1901coder/HackForge

## 📌 Project Overview

HackForge simplifies hackathon participation by bringing event management, team formation, participant profiles, and collaboration features together in one platform.

It provides a responsive frontend and a RESTful backend API, with role-based access for participants and administrators.

## ✨ Key Features

### 🔐 Authentication & Authorization
- User registration and login
- Secure password hashing
- JWT-based authentication
- Role-based authorization
- Separate participant and admin access

### 🏆 Hackathon Management
- Browse available hackathons
- Search hackathons by title
- View hackathon details
- Create and manage hackathon records
- Track hackathon registrations

### 👥 Team Management
- Create teams
- Join existing teams
- View team members and team leaders
- Manage team participation
- View team information

### 🧠 Skill-Based Team Matching
- Add and manage technical skills
- Select skill proficiency levels
- Find potential teammates
- Generate recommendations using a rule-based matching system

### 👤 User Profiles
- View and update profile information
- Add and remove technical skills
- View team information
- View hackathon registrations

### 📋 Hackathon Registration
- Register for hackathons
- Prevent duplicate registrations
- Cancel registrations

### 💬 Real-Time Team Chat
- SignalR-based communication
- Team-specific chat groups
- Real-time message exchange

### 🔔 Notifications
- View notifications
- Mark notifications as read
- Delete notifications

### 📊 Dashboard & Analytics
- Total users
- Total hackathons
- Total teams
- Total participants
- Total registrations
- Team formation rate
- Registration activity
- Average team size

### 🛡️ Admin Panel
- Admin-only access
- View platform statistics
- View registered users
- Manage hackathons
- View teams
- Export dashboard reports in PDF and Excel formats

### 🏅 Leaderboard
- Display team rankings
- View team participation statistics

### 🌌 Modern Frontend
- Responsive web interface
- Professional visual design
- 3D animated sphere and particles
- Public landing page
- Login and registration interface
- Interactive dashboard

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| C# | Backend programming |
| ASP.NET Core Web API | REST API development |
| .NET 10 | Application framework |
| Entity Framework Core | Database operations |
| SQL Server / LocalDB | Database |
| HTML5 | Frontend structure |
| CSS3 | Styling and animations |
| JavaScript | Frontend functionality |
| JWT | Authentication |
| SignalR | Real-time communication |
| Swagger / OpenAPI | API documentation |
| ClosedXML | Excel report generation |
| QuestPDF | PDF report generation |
| Git & GitHub | Version control |

## 📂 Project Structure

```text
HackForge/
│
├── HackForge.API.slnx
├── .gitignore
├── README.md
│
└── HackForge.API/
    ├── Controllers/
    ├── Data/
    ├── DTOs/
    ├── Hubs/
    ├── Migrations/
    ├── Models/
    ├── Properties/
    │
    ├── HackForge.Frontend/
    │   ├── index.html
    │   ├── style.css
    │   ├── script.js
    │   └── 3d-scene.js
    │
    ├── Program.cs
    ├── HackForge.API.csproj
    └── appsettings.example.json
```

## ⚙️ Installation & Setup

### Prerequisites

Install the following software:

- Visual Studio 2022 or a compatible IDE supporting .NET 10
- .NET 10 SDK
- SQL Server LocalDB or SQL Server
- Git
- Modern web browser

### 1. Clone the Repository

```bash
git clone https://github.com/Yash1901coder/HackForge.git
```

### 2. Open the Project

Open `HackForge.API.slnx` in Visual Studio.

### 3. Configure the Database

Configure the `DefaultConnection` connection string in your local application configuration.

Use your own SQL Server or LocalDB connection details.

### 4. Configure JWT Authentication

Configure the JWT settings locally, including:

- Secret signing key
- Issuer
- Audience

Do not publish production credentials or secret keys.

### 5. Restore Dependencies

Run:

```bash
dotnet restore
```

### 6. Apply Database Migrations

Make sure Entity Framework Core tools are installed.

```bash
dotnet tool install --global dotnet-ef
```

Then apply the migrations:

```bash
dotnet ef database update --project HackForge.API/HackForge.API.csproj
```

### 7. Build the Project

```bash
dotnet build HackForge.API/HackForge.API.csproj
```

### 8. Run the Application

```bash
dotnet run --project HackForge.API/HackForge.API.csproj
```

Open the configured application URL in your browser.

## 🔒 Security Notes

- Never commit `appsettings.json` containing secrets.
- Keep database connection strings private.
- Use secure JWT signing keys.
- Use HTTPS in production.
- Keep publish profile credentials private.

## 🚀 Deployment

HackForge is deployed using MonsterASP hosting.

**Live Application:** http://hackforge-yash.flyasp.net/

## 📸 Screenshots

Application screenshots will be added here to demonstrate:

- Public Landing Page
- Participant Dashboard
- Admin Dashboard
- Hackathon Management
- Team Management
- My Profile
- Real-Time Team Chat
- Leaderboard

## 🎯 Project Objective

The objective of HackForge is to simplify hackathon participation through a centralized platform for hackathon discovery, registration, team formation, skill-based teammate matching, and collaboration.

## 👨‍💻 Author

**Yash Raj Shukla**

GitHub: [Yash1901coder](https://github.com/Yash1901coder)

**Project:** HackForge – Hackathon Management & Team Matching Platform

---

⭐ If you find this project interesting, consider giving the repository a star!