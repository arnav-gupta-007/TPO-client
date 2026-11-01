export function getDriveStatus(drive = {}) {
  // The API status is calculated by server/src/modules/drive-status.js, the
  // same source used by dashboard metrics and drive previews.
  const serverStatus = drive.derived_status || drive.status;
  if (["upcoming", "active", "completed"].includes(serverStatus)) {
    return serverStatus;
  }

  if (drive.passed_final_round === true) return "completed";

  const hasAttendance =
    drive.has_attendance === true ||
    (drive.drive_registrations || []).some(
      (registration) => registration.attendance_status === "present",
    );
  return hasAttendance ? "active" : "upcoming";
}

export function getDriveStatusLabel(status) {
  return ({ upcoming: "Upcoming", active: "Active", completed: "Finished" })[
    status
  ] || "—";
}
