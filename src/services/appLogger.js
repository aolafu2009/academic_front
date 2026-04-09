const APP_LOG_ENDPOINT = import.meta.env.VITE_APP_LOG_ENDPOINT || ""

function toSerializableError(error) {
  return {
    message: error?.message || "Unknown error",
    stack: error?.stack || "",
    responseStatus: error?.response?.status,
    responseData: error?.response?.data || null
  }
}

export function logClientError(error, context = {}) {
  const payload = {
    level: "error",
    timestamp: new Date().toISOString(),
    context,
    error: toSerializableError(error),
    userAgent: navigator.userAgent,
    pathname: window.location.pathname
  }

  console.error("[client-error]", payload)

  if (!APP_LOG_ENDPOINT) return

  try {
    const body = JSON.stringify(payload)
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" })
      navigator.sendBeacon(APP_LOG_ENDPOINT, blob)
      return
    }

    fetch(APP_LOG_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true
    }).catch(() => {})
  } catch {
    // noop: logging must never block app flow
  }
}
