import * as authService from "../services/auth.service.js";
import { isValidNewPassword } from "../utils/passwordPolicy.js";

function handleLoginPolicyError(error, res) {
  if (error.message === "MAINTENANCE_MODE") {
    return res
      .status(503)
      .json({ message: "StudyHub đang bảo trì. Vui lòng quay lại sau." });
  }
  if (error.message === "NOT_CTU_EMAIL") {
    return res
      .status(403)
      .json({
        message: "Chỉ chấp nhận email sinh viên hoặc cán bộ của ĐH Cần Thơ.",
      });
  }
  return null;
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    if (
      !name?.trim() ||
      !/^\S+@\S+\.\S+$/.test(email || "") ||
      !isValidNewPassword(password)
    ) {
      return res.status(400).json({
        message:
          "Vui lòng nhập họ tên, email hợp lệ và mật khẩu từ 8 ký tự, tối đa 72 byte.",
      });
    }

    const result = await authService.register({ name, email, password });
    return res.status(201).json(result);
  } catch (error) {
    if (handleLoginPolicyError(error, res)) return;
    if (error.code === 11000) {
      return res.status(409).json({ message: "Email này đã được sử dụng." });
    }
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const account = req.body.account || req.body.email || req.body.username;
    const { password } = req.body;

    if (!account || !password) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập tên đăng nhập/email và mật khẩu." });
    }

    const result = await authService.login({ account, password });
    return res.json(result);
  } catch (error) {
    if (handleLoginPolicyError(error, res)) return;
    if (error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({
        message: "Tên đăng nhập, email hoặc mật khẩu không chính xác.",
      });
    }
    next(error);
  }
}

export async function googleLogin(req, res, next) {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res
        .status(400)
        .json({ message: "Thiếu thông tin xác thực từ Google." });
    }

    const result = await authService.loginWithGoogle({ credential });
    return res.json(result);
  } catch (error) {
    if (handleLoginPolicyError(error, res)) return;
    if (error.message === "GOOGLE_AUTH_FAILED") {
      return res
        .status(401)
        .json({ message: "Xác thực tài khoản Google thất bại." });
    }
    if (error.message === "USER_BANNED") {
      return res.status(403).json({ message: "Tài khoản của bạn đã bị khóa." });
    }
    next(error);
  }
}

export async function onboarding(req, res, next) {
  try {
    const result = await authService.completeOnboarding(req.auth.sub, req.body);
    return res.json({
      message: "Hoàn tất thiết lập tài khoản thành công!",
      user: result,
    });
  } catch (error) {
    if (handleLoginPolicyError(error, res)) return;
    if (error.message === "INVALID_FACULTY")
      return res
        .status(400)
        .json({ message: "Vui lòng chọn Khoa / Trường / Viện hợp lệ." });
    if (error.message === "PROFILE_ALREADY_COMPLETED")
      return res
        .status(409)
        .json({
          message:
            "Tài khoản đã được thiết lập. Hãy dùng trang Cài đặt tài khoản.",
        });
    if (error.message === "USER_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy người dùng." });
    if (error.message === "USERNAME_EXISTS" || error.code === 11000) {
      return res.status(409).json({
        message:
          "Tên đăng nhập này đã có người sử dụng. Vui lòng chọn tên khác.",
      });
    }
    if (error.message === "INVALID_SETUP_PASSWORD") {
      return res
        .status(400)
        .json({ message: "Mật khẩu thiết lập phải từ 8 - 32 ký tự" });
    }
    return handleAccountError(error, res, next);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await authService.getProfile(req.auth.sub);
    return res.json(authService.publicAccount(user));
  } catch (error) {
    if (error.message === "INACTIVE_USER") {
      return res.status(401).json({ message: "Tài khoản không hoạt động." });
    }
    next(error);
  }
}

const accountErrors = {
  INVALID_PHONE_NUMBER: [400, "Số điện thoại phải có đủ 9 chữ số sau +84."],
  NAME_REQUIRED: [400, "Vui lòng nhập họ và tên."],
  INVALID_NAME: [
    400,
    "Họ và tên phải có ít nhất 2 từ, từ 3 - 50 ký tự và đúng định dạng",
  ],
  INACTIVE_USER: [401, "Tài khoản không hoạt động."],
  INVALID_FAVORITE_TOPICS: [
    400,
    "Vui lòng chọn tối đa 3 chủ đề đang hoạt động.",
  ],
  INVALID_PROFILE: [400, "Thông tin hồ sơ không hợp lệ."],
  INVALID_FACULTY: [400, "Vui lòng chọn Khoa / Trường / Viện hợp lệ."],
  INVALID_BIRTH_DATE: [400, "Vui lòng chọn ngày sinh hợp lệ."],
  INVALID_NEW_PASSWORD: [
    400,
    "Nhập mật khẩu hiện tại và mật khẩu mới từ 8 ký tự, tối đa 72 byte.",
  ],
  INVALID_SETUP_PASSWORD: [400, "Mật khẩu thiết lập phải từ 8 - 32 ký tự"],
  PASSWORD_ALREADY_SET: [
    409,
    "Tài khoản đã có mật khẩu. Hãy tải lại trang để đổi mật khẩu.",
  ],
  PASSWORD_SETUP_UNAVAILABLE: [
    409,
    "Không thể thiết lập mật khẩu. Hãy tải lại trang và thử lại.",
  ],
  NO_PASSWORD: [
    400,
    "Tài khoản này đăng nhập qua Google và chưa có mật khẩu StudyHub.",
  ],
  WRONG_PASSWORD: [400, "Mật khẩu hiện tại không đúng hoặc đã thay đổi."],
  SAME_PASSWORD: [400, "Mật khẩu mới phải khác mật khẩu hiện tại."],
};

function handleAccountError(error, res, next) {
  if (!Object.hasOwn(accountErrors, error.message)) return next(error);
  const match = accountErrors[error.message];
  return res.status(match[0]).json({ message: match[1] });
}

export async function updateMe(req, res, next) {
  try {
    res.json(await authService.updateProfile(req.auth.sub, req.body ?? {}));
  } catch (error) {
    handleAccountError(error, res, next);
  }
}

export async function getFavoriteTopics(req, res, next) {
  try {
    res.json({ topicIds: await authService.getFavoriteTopics(req.auth.sub) });
  } catch (error) {
    handleAccountError(error, res, next);
  }
}

export async function updateFavoriteTopics(req, res, next) {
  try {
    res.json({
      topicIds: await authService.saveFavoriteTopics(
        req.auth.sub,
        req.body ?? {},
      ),
    });
  } catch (error) {
    handleAccountError(error, res, next);
  }
}

export async function setupPassword(req, res, next) {
  try {
    res.json(
      await authService.setupPassword(req.auth.sub, req.body?.newPassword),
    );
  } catch (error) {
    handleAccountError(error, res, next);
  }
}

export async function updatePassword(req, res, next) {
  try {
    await authService.changePassword(req.auth.sub, req.body ?? {});
    res.sendStatus(204);
  } catch (error) {
    handleAccountError(error, res, next);
  }
}
