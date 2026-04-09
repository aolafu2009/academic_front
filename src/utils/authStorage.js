const ACCESS_TOKEN_KEY = "access_token"
const TOKEN_TYPE_KEY = "token_type"
const USER_KEY = "user"

export function saveAuth(authData) {
  localStorage.setItem(ACCESS_TOKEN_KEY, authData.access_token || "")
  localStorage.setItem(TOKEN_TYPE_KEY, authData.token_type || "Bearer")
  localStorage.setItem(USER_KEY, JSON.stringify(authData.user || {}))
}

export function clearAuth() {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(TOKEN_TYPE_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY) || ""
}

export function getAuthHeader() {
  const token = getAccessToken()
  if (!token) return ""

  const tokenType = localStorage.getItem(TOKEN_TYPE_KEY) || "Bearer"
  return `${tokenType} ${token}`
}

export function getCurrentUser() {
  const userRaw = localStorage.getItem(USER_KEY)
  if (!userRaw) return null

  try {
    return JSON.parse(userRaw)
  } catch {
    return null
  }
}
