export function normalizeProfileName(value) {
  return value.trim().normalize("NFC");
}

export function profileNameError(name) {
  if (!name) return "Vui lòng nhập họ và tên.";

  const length = [...name].length;
  if (
    name.split(/ +/).length < 2 ||
    length < 3 ||
    length > 50 ||
    !/^\p{L}[\p{L}\p{M}]*(?:[ '’.-]+\p{L}[\p{L}\p{M}]*)*\.?$/u.test(name)
  ) {
    return "Họ và tên phải có ít nhất 2 từ, từ 3 - 50 ký tự và đúng định dạng";
  }
  return "";
}
