import axios from "axios"
import { getAuthHeader } from "../utils/authStorage"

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

export default http
