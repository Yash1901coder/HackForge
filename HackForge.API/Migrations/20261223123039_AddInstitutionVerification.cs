using Microsoft.EntityFrameworkCore.Migrations;

namespace HackForge.API.Migrations
{
    public partial class AddInstitutionVerification : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsInstitutionVerified",
                table: "Users",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsInstitutionVerified",
                table: "Users");
        }
    }
}