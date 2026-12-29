using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Attendanceapi.Migrations
{
    /// <inheritdoc />
    public partial class AddAttendanceRecordsTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AttendanceRecords",
                columns: table => new
                {
                    AttendanceId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: true),
                    EmployeeId = table.Column<int>(type: "int", nullable: true),
                    EmployeeName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    EmployeeCode = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    WorkDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    PunchInTime = table.Column<DateTime>(type: "datetime2", nullable: false),
                    PunchOutTime = table.Column<DateTime>(type: "datetime2", nullable: true),
                    PunchInPhoto = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PunchInNotes = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                    PunchOutNotes = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                    Status = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    TotalMinutes = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceRecords", x => x.AttendanceId);
                    table.ForeignKey(
                        name: "FK_AttendanceRecords_Employees_EmployeeId",
                        column: x => x.EmployeeId,
                        principalTable: "Employees",
                        principalColumn: "EmployeeId");
                    table.ForeignKey(
                        name: "FK_AttendanceRecords_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_AttendanceRecords_EmployeeId_PunchInTime",
                table: "AttendanceRecords",
                columns: new[] { "EmployeeId", "PunchInTime" });

            migrationBuilder.CreateIndex(
                name: "IX_AttendanceRecords_UserId_PunchInTime",
                table: "AttendanceRecords",
                columns: new[] { "UserId", "PunchInTime" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AttendanceRecords");
        }
    }
}
