import { logClientError } from "../services/appLogger"

export function registerGlobalErrorHandlers(app) {
  app.config.errorHandler = (error, instance, info) => {
    logClientError(error, {
      source: "vue-error-handler",
      component: instance?.$?.type?.name || "anonymous-component",
      info
    })
  }

  window.addEventListener("error", (event) => {
    logClientError(event.error || new Error(event.message), {
      source: "window-error",
      filename: event.filename,
      line: event.lineno,
      column: event.colno
    })
  })

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason))
    logClientError(reason, {
      source: "unhandled-promise-rejection"
    })
  })
}
