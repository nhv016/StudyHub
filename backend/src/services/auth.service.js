import Category from "../models/Category.js";
import bcrypt from "bcryptjs";
import { getSystemSettings } from "./systemSettings.service.js";
import { isValidNewPassword } from "../utils/passwordPolicy.js";
import { User } from "../models/index.js";
import { createToken } from "../middleware/auth.js";

function isCtuEmail(email) {
  return /@(?:student\.)?ctu\.edu\.vn$/i.test(email);
}

async function checkLoginPolicy({ email, role }) {
  if (role === "admin") return;
  const { maintenanceMode, requireStudentEmail } = await getSystemSettings(
    "maintenanceMode",
    "requireStudentEmail",
  );
  if (maintenanceMode) throw new Error("MAINTENANCE_MODE");
  if (requireStudentEmail && !isCtuEmail(email))
    throw new Error("NOT_CTU_EMAIL");
}

export async function register({ name, email, password }) {
  await checkLoginPolicy({ email });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name: name.trim(), email, passwordHash });
  return {
    token: createToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export async function login({ account, password }) {
  const cleanAccount = account.trim().toLowerCase();
  const user = await User.findOne({
    $or: [{ email: cleanAccount }, { username: cleanAccount }],
  });

  if (!user || !user.passwordHash) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword || user.status !== "active") {
    throw new Error("INVALID_CREDENTIALS");
  }
  await checkLoginPolicy(user);

  return {
    token: createToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      userType: user.userType,
      faculty: user.faculty,
      isProfileCompleted: user.isProfileCompleted,
    },
  };
}

export async function loginWithGoogle({ credential }) {
  const googleRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`,
  );
  if (!googleRes.ok) throw new Error("GOOGLE_AUTH_FAILED");

  const payload = await googleRes.json();
  const email = payload.email?.toLowerCase();
  const googleId = payload.sub;
  const name = payload.name;

  const audience = process.env.GOOGLE_CLIENT_ID;
  if (
    !email ||
    !googleId ||
    ![true, "true"].includes(payload.email_verified) ||
    (audience && payload.aud !== audience)
  ) {
    throw new Error("GOOGLE_AUTH_FAILED");
  }
  const isStudent = email.endsWith("@student.ctu.edu.vn");
  const isStaff = email.endsWith("@ctu.edu.vn");
  if (!isCtuEmail(email) && !audience) throw new Error("GOOGLE_AUTH_FAILED");

  const emailPrefix = email.split("@")[0];
  const userType = isStaff ? "ctu_personnel" : "student";

  const extractedUsername = isStudent
    ? emailPrefix.match(/([a-z]\d{7})$/i)?.[1].toLowerCase() || emailPrefix
    : emailPrefix;

  let user = await User.findOne({ email });
  await checkLoginPolicy({ email, role: user?.role });

  if (!user) {
    user = await User.create({
      name,
      email,
      username: extractedUsername,
      userType,
      role: "student",
      googleId,
      isProfileCompleted: false,
    });
  } else {
    if (user.status !== "active") throw new Error("USER_BANNED");
    if (!user.googleId) user.googleId = googleId;
    if (!user.isProfileCompleted || user.username === emailPrefix) {
      user.username = extractedUsername;
    }
    await user.save();
  }

  return {
    token: createToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      userType: user.userType,
      faculty: user.faculty,
      isProfileCompleted: user.isProfileCompleted,
    },
  };
}

async function validateFaculty(value) {
  if (typeof value !== "string" || value.trim().length > 200)
    throw new Error("INVALID_FACULTY");
  const faculty = value.trim();
  if (
    faculty &&
    !(await Category.exists({
      name: faculty,
      active: { $ne: false },
      ctuKey: { $ne: "general" },
    }))
  ) {
    throw new Error("INVALID_FACULTY");
  }
  return faculty;
}

function validateProfileName(value) {
  const name = typeof value === "string" ? value.trim().normalize("NFC") : "";
  if (!name) throw new Error("NAME_REQUIRED");
  const nameLength = [...name].length;
  if (
    name.split(/ +/).length < 2 ||
    nameLength < 3 ||
    nameLength > 50 ||
    !/^\p{L}[\p{L}\p{M}]*(?:[ '’.-]+\p{L}[\p{L}\p{M}]*)*\.?$/u.test(name)
  ) {
    throw new Error("INVALID_NAME");
  }
  return name;
}

function validatePhoneNumber(value) {
  if (typeof value !== "string" || !/^\+84[0-9]{9}$/.test(value))
    throw new Error("INVALID_PHONE_NUMBER");
  return value;
}

export async function completeOnboarding(userId, data) {
  const user = await User.findById(userId);
  if (!user || user.status !== "active") throw new Error("USER_NOT_FOUND");
  if (user.isProfileCompleted) throw new Error("PROFILE_ALREADY_COMPLETED");
  await checkLoginPolicy(user);

  user.name = validateProfileName(data.name);
  if (data.dateOfBirth) user.dateOfBirth = data.dateOfBirth;
  if (data.phoneNumber !== undefined && data.phoneNumber !== "")
    user.phoneNumber = validatePhoneNumber(data.phoneNumber);
  if (data.faculty !== undefined)
    user.faculty = await validateFaculty(data.faculty);
  if (data.gender) user.gender = data.gender;
  if (data.address?.trim()) user.address = data.address.trim();

  if (!data.skipCredentials) {
    if (data.username?.trim()) {
      const cleanUsername = data.username.trim().toLowerCase();
      const exists = await User.findOne({
        username: cleanUsername,
        _id: { $ne: user._id },
      });
      if (exists) throw new Error("USERNAME_EXISTS");
      user.username = cleanUsername;
    }
    if (data.password !== undefined && data.password !== "") {
      validateSetupPassword(data.password);
      user.passwordHash = await bcrypt.hash(data.password, 12);
    }
  }

  user.isProfileCompleted = true;
  await user.save();

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
    role: user.role,
    userType: user.userType,
    faculty: user.faculty,
    isProfileCompleted: user.isProfileCompleted,
  };
}

export async function getProfile(userId) {
  const user = await User.findOne({ _id: userId, status: "active" });
  if (!user) throw new Error("INACTIVE_USER");
  return user;
}

export async function getFavoriteTopics(userId) {
  const user = await getProfile(userId);
  return user.favoriteTopicIds ?? [];
}

export async function saveFavoriteTopics(userId, { topicIds }) {
  if (
    !Array.isArray(topicIds) ||
    topicIds.length > 3 ||
    topicIds.some(
      (id) => typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id),
    ) ||
    new Set(topicIds).size !== topicIds.length
  ) {
    throw new Error("INVALID_FAVORITE_TOPICS");
  }
  if (
    topicIds.length &&
    (await Category.countDocuments({
      _id: { $in: topicIds },
      active: { $ne: false },
    })) !== topicIds.length
  ) {
    throw new Error("INVALID_FAVORITE_TOPICS");
  }
  const user = await User.findOneAndUpdate(
    { _id: userId, status: "active" },
    { $set: { favoriteTopicIds: topicIds } },
    { new: true },
  );
  if (!user) throw new Error("INACTIVE_USER");
  return user.favoriteTopicIds;
}

export function publicAccount(user) {
  const {
    id,
    name,
    email,
    username,
    role,
    userType,
    isProfileCompleted,
    dateOfBirth,
    gender,
    phoneNumber,
    address,
    faculty,
    showBanner,
  } = user;
  return {
    id,
    name,
    email,
    username,
    role,
    userType,
    isProfileCompleted,
    dateOfBirth,
    gender,
    phoneNumber,
    address,
    faculty,
    showBanner,
    hasPassword: Boolean(user.passwordHash),
  };
}

export async function updateProfile(userId, data) {
  const changes = {};
  for (const [field, limit] of Object.entries({
    dateOfBirth: 10,
    gender: 8,
    address: 250,
  })) {
    if (data[field] === undefined) continue;
    if (typeof data[field] !== "string" || data[field].trim().length > limit) {
      throw new Error("INVALID_PROFILE");
    }
    changes[field] = data[field].trim();
  }
  if (data.name !== undefined) changes.name = validateProfileName(data.name);
  if (changes.gender && !["Nam", "Nữ", "Khác"].includes(changes.gender)) {
    throw new Error("INVALID_PROFILE");
  }
  if (data.faculty !== undefined)
    changes.faculty = await validateFaculty(data.faculty);
  if (data.phoneNumber !== undefined || Object.keys(changes).length > 0) {
    changes.phoneNumber = validatePhoneNumber(data.phoneNumber);
  }
  if (changes.dateOfBirth) {
    const date = new Date(changes.dateOfBirth + "T00:00:00Z");
    const today = new Date(Date.now() + 7 * 60 * 60_000)
      .toISOString()
      .slice(0, 10);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== changes.dateOfBirth ||
      changes.dateOfBirth > today
    )
      throw new Error("INVALID_BIRTH_DATE");
  }
  if (data.showBanner !== undefined) {
    if (typeof data.showBanner !== "boolean")
      throw new Error("INVALID_PROFILE");
    changes.showBanner = data.showBanner;
  }
  const user = await User.findOneAndUpdate(
    { _id: userId, status: "active" },
    { $set: changes },
    { new: true, runValidators: true },
  );
  if (!user) throw new Error("INACTIVE_USER");
  return publicAccount(user);
}

function validateSetupPassword(password) {
  if (
    !isValidNewPassword(password) ||
    password.length > 32 ||
    /\s/u.test(password)
  ) {
    throw new Error("INVALID_SETUP_PASSWORD");
  }
}

export async function setupPassword(userId, newPassword) {
  validateSetupPassword(newPassword);
  const user = await getProfile(userId);
  if (user.passwordHash) throw new Error("PASSWORD_ALREADY_SET");
  if (!user.googleId || !user.isProfileCompleted)
    throw new Error("PASSWORD_SETUP_UNAVAILABLE");

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const account = await User.findOneAndUpdate(
    {
      _id: userId,
      status: "active",
      isProfileCompleted: true,
      googleId: user.googleId,
      passwordHash: { $in: [null, ""] },
    },
    { $set: { passwordHash } },
    { new: true, runValidators: true },
  );
  if (!account) throw new Error("PASSWORD_SETUP_UNAVAILABLE");
  return publicAccount(account);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    !isValidNewPassword(newPassword)
  ) {
    throw new Error("INVALID_NEW_PASSWORD");
  }
  const user = await getProfile(userId);
  if (!user.passwordHash) throw new Error("NO_PASSWORD");
  if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
    throw new Error("WRONG_PASSWORD");
  if (await bcrypt.compare(newPassword, user.passwordHash))
    throw new Error("SAME_PASSWORD");

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const { matchedCount } = await User.updateOne(
    { _id: userId, status: "active", passwordHash: user.passwordHash },
    { $set: { passwordHash } },
  );
  if (!matchedCount) throw new Error("WRONG_PASSWORD");
}
