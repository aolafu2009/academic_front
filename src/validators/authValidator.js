function required(value, fieldName) {
  if (typeof value !== "string" || !value.trim()) {
    return `${fieldName}不能为空。`
  }
  return ""
}

export function validateLoginPayload(payload = {}) {
  const usernameError = required(payload.username, "账号")
  if (usernameError) {
    return { valid: false, message: usernameError }
  }

  const passwordError = required(payload.password, "密码")
  if (passwordError) {
    return { valid: false, message: passwordError }
  }

  return { valid: true, message: "", data: { username: payload.username.trim(), password: payload.password } }
}
