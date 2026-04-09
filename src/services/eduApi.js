import axios from "axios"
import http from "./http"

const DEFAULT_OMISE_PUBLIC_KEY = "pkey_test_67abckdrkt1iryyc13l"
const OMISE_TOKEN_URL = "https://vault.omise.co/tokens"

function extractList(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.data?.data)) return payload.data.data
  if (Array.isArray(payload?.list)) return payload.list
  if (Array.isArray(payload?.items)) return payload.items
  return []
}

function extractMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  )
}

export async function fetchCourses() {
  const { data } = await http.get("/courses")
  return extractList(data)
}

export async function createCourse(payload) {
  const { data } = await http.post("/courses", payload)
  return data
}

export async function searchStudentsByName(name = "") {
  const params = {}
  if (name) {
    params.name = name.includes("%") ? name : `${name}%`
  }

  const { data } = await http.get("/students", { params })
  return extractList(data)
}

export async function fetchBills() {
  const { data } = await http.get("/bills")
  return extractList(data)
}

export async function createBill(courseId, studentId) {
  const { data } = await http.post("/bills", {
    course_id: courseId,
    student_id: studentId
  })
  return data
}

export async function createOmiseToken(
  publicKey = import.meta.env.VITE_OMISE_PUBLIC_KEY || DEFAULT_OMISE_PUBLIC_KEY
) {
  if (!publicKey) {
    throw new Error("缺少 OMISE 公钥配置，请设置 VITE_OMISE_PUBLIC_KEY。")
  }

  const params = new URLSearchParams({
    "card[name]": "JOHN DOE",
    "card[number]": "4242424242424242",
    "card[expiration_month]": "12",
    "card[expiration_year]": "2030",
    "card[security_code]": "123"
  })

  const { data } = await axios.post(OMISE_TOKEN_URL, params, {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${btoa(`${publicKey}:`)}`
    }
  })

  if (!data?.id) {
    throw new Error(data?.message || "Omise token 创建失败。")
  }

  return data.id
}

export async function payBill(billNo, paymentProvider = "omise", omiseToken = "") {
  const payload = {
    payment_provider: paymentProvider
  }

  if (paymentProvider === "omise") {
    payload.omise_token = omiseToken
  }

  const { data } = await http.post(`/bills/${billNo}/pay`, payload)
  return data
}

export { extractMessage }
