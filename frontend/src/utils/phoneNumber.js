export function phoneNumberError(value, { required = false } = {}) {
  return (required || value) && !/^\+84[0-9]{9}$/.test(value)
    ? "Số điện thoại phải có đủ 9 chữ số sau +84."
    : "";
}
