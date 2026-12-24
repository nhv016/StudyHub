import User from "../models/User.js";

export async function canSendAnnouncement(auth, value) {
  if (value !== true && value !== "true") return false;
  if (
    auth.role !== "admin" ||
    !(await User.exists({ _id: auth.sub, role: "admin", status: "active" }))
  ) {
    throw new Error("ANNOUNCEMENT_FORBIDDEN");
  }
  return true;
}
