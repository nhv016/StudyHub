export function setupPasswordError(password, confirmation) {
  if (/\s/u.test(password) || /\s/u.test(confirmation)) {
    return "Mật khẩu không được chứa khoảng trắng.";
  }
  if (
    password.length < 8 ||
    password.length > 32 ||
    new TextEncoder().encode(password).length > 72
  ) {
    return "Mật khẩu thiết lập phải từ 8 - 32 ký tự";
  }
  if (password !== confirmation)
    return "Mật khẩu xác nhận không khớp. Vui lòng nhập lại.";
  return "";
}
