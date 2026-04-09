import axios from "axios"
import { getAuthHeader } from "../utils/authStorage"
import { logClientError } from "./appLogger"

const apiBaseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8081/api"

const http = axios.create({
  baseURL: apiBaseURL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json"
  }
})

http.interceptors.request.use((config) => {
  const authorization = getAuthHeader()
  if (authorization) {
    config.headers.Authorization = authorization
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    logClientError(error, {
      source: "axios-response-interceptor",
      method: error?.config?.method,
      url: error?.config?.url,
      status: error?.response?.status
    })
    return Promise.reject(error)
  }
)

export default http
