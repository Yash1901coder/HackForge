
using HackForge.API.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ClosedXML.Excel;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace HackForge.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DashboardController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public DashboardController(ApplicationDbContext context)
        {
            _context = context;
        }

        // QuestPDF Community License for educational use
        static DashboardController()
        {
            QuestPDF.Settings.License = LicenseType.Community;
        }

        // Dashboard statistics
        [HttpGet("summary")]
        public async Task<IActionResult> GetDashboardSummary()
        {
            var stats = await GetStats();

            return Ok(new
            {
                message = "Dashboard statistics retrieved successfully!",
                totalUsers = stats.TotalUsers,
                totalHackathons = stats.TotalHackathons,
                totalTeams = stats.TotalTeams,
                totalParticipants = stats.TotalParticipants,
                totalRegistrations = stats.TotalRegistrations
            });
        }

        // Export dashboard as PDF
        [HttpGet("export/pdf")]
        public async Task<IActionResult> ExportDashboardPdf()
        {
            var stats = await GetStats();

            var pdf = Document.Create(document =>
            {
                document.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(40);

                    page.Header()
                        .Text("HACKFORGE DASHBOARD REPORT")
                        .FontSize(20)
                        .Bold()
                        .FontColor(Colors.Purple.Darken2);

                    page.Content().PaddingVertical(25).Column(column =>
                    {
                        column.Spacing(15);

                        column.Item().Text(
                            $"Generated On: {DateTime.Now:dd-MM-yyyy hh:mm tt}"
                        ).FontSize(11);

                        column.Item().Text("Platform Statistics")
                            .FontSize(16)
                            .Bold();

                        column.Item().Table(table =>
                        {
                            table.ColumnsDefinition(columns =>
                            {
                                columns.RelativeColumn(3);
                                columns.RelativeColumn(2);
                            });

                            table.Header(header =>
                            {
                                header.Cell().Element(HeaderStyle)
                                    .Text("Metric");

                                header.Cell().Element(HeaderStyle)
                                    .Text("Total");
                            });

                            AddPdfRow(table, "Total Users", stats.TotalUsers);
                            AddPdfRow(table, "Total Hackathons", stats.TotalHackathons);
                            AddPdfRow(table, "Total Teams", stats.TotalTeams);
                            AddPdfRow(table, "Total Participants", stats.TotalParticipants);
                            AddPdfRow(table, "Total Registrations", stats.TotalRegistrations);
                        });
                    });

                    page.Footer()
                        .AlignCenter()
                        .Text("HackForge - Hackathon Management Platform")
                        .FontSize(10);
                });
            }).GeneratePdf();

            return File(
                pdf,
                "application/pdf",
                "HackForge_Dashboard_Report.pdf"
            );
        }

        // Export dashboard as Excel
        [HttpGet("export/excel")]
        public async Task<IActionResult> ExportDashboardExcel()
        {
            var stats = await GetStats();

            using var workbook = new XLWorkbook();

            var worksheet = workbook.Worksheets.Add("Dashboard Report");

            worksheet.Cell("A1").Value = "HACKFORGE DASHBOARD REPORT";
            worksheet.Cell("A1").Style.Font.Bold = true;
            worksheet.Cell("A1").Style.Font.FontSize = 18;

            worksheet.Cell("A2").Value = "Generated On";
            worksheet.Cell("B2").Value = DateTime.Now.ToString("dd-MM-yyyy hh:mm tt");

            worksheet.Cell("A4").Value = "Metric";
            worksheet.Cell("B4").Value = "Total";

            worksheet.Cell("A4").Style.Font.Bold = true;
            worksheet.Cell("B4").Style.Font.Bold = true;

            worksheet.Cell("A5").Value = "Total Users";
            worksheet.Cell("B5").Value = stats.TotalUsers;

            worksheet.Cell("A6").Value = "Total Hackathons";
            worksheet.Cell("B6").Value = stats.TotalHackathons;

            worksheet.Cell("A7").Value = "Total Teams";
            worksheet.Cell("B7").Value = stats.TotalTeams;

            worksheet.Cell("A8").Value = "Total Participants";
            worksheet.Cell("B8").Value = stats.TotalParticipants;

            worksheet.Cell("A9").Value = "Total Registrations";
            worksheet.Cell("B9").Value = stats.TotalRegistrations;

            worksheet.Range("A4:B4").Style.Fill.BackgroundColor =
                XLColor.LightBlue;

            worksheet.Columns().AdjustToContents();

            using var stream = new MemoryStream();
            workbook.SaveAs(stream);

            return File(
                stream.ToArray(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "HackForge_Dashboard_Report.xlsx"
            );
        }

        // Get dashboard data
        private async Task<DashboardStats> GetStats()
        {
            var totalUsers = await _context.Users.CountAsync();
            var totalHackathons = await _context.Hackathons.CountAsync();
            var totalTeams = await _context.Teams.CountAsync();

            var totalRegistrations = await _context.HackathonRegistrations
                .CountAsync();

            var totalParticipants = await _context.HackathonRegistrations
                .Select(r => r.UserId)
                .Distinct()
                .CountAsync();

            return new DashboardStats
            {
                TotalUsers = totalUsers,
                TotalHackathons = totalHackathons,
                TotalTeams = totalTeams,
                TotalParticipants = totalParticipants,
                TotalRegistrations = totalRegistrations
            };
        }

        private static void AddPdfRow(
            TableDescriptor table,
            string metric,
            int total)
        {
            table.Cell().Element(CellStyle).Text(metric);
            table.Cell().Element(CellStyle).Text(total.ToString());
        }

        private static IContainer HeaderStyle(IContainer container)
        {
            return container
                .Background(Colors.Purple.Lighten3)
                .Padding(8)
                .Border(1)
                .BorderColor(Colors.Grey.Lighten2);
        }

        private static IContainer CellStyle(IContainer container)
        {
            return container
                .Border(1)
                .BorderColor(Colors.Grey.Lighten2)
                .Padding(8);
        }

        private class DashboardStats
        {
            public int TotalUsers { get; set; }
            public int TotalHackathons { get; set; }
            public int TotalTeams { get; set; }
            public int TotalParticipants { get; set; }
            public int TotalRegistrations { get; set; }
        }
    }
}
