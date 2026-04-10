import axios from "axios"
import http from "./http"
const OMISE_TOKEN_URL = "https://vault.omise.co/tokens"
const DEFAULT_PER_PAGE = 20
const MAX_PER_PAGE = 100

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

function toPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10)
  if (Number.isNaN(parsed) || parsed <= 0) return fallback
  return parsed
}

function normalizePerPage(value) {
  const perPage = toPositiveInt(value, DEFAULT_PER_PAGE)
  return Math.min(perPage, MAX_PER_PAGE)
}

function extractPagination(payload, page, perPage, itemCount) {
  const candidates = [payload, payload?.data, payload?.meta].filter(Boolean)
  const picked = candidates.find((item) => {
    return (
      item?.current_page !== undefined ||
      item?.last_page !== undefined ||
      item?.per_page !== undefined ||
      item?.total !== undefined
    )
  })

  if (!picked) {
    return {
      page,
      perPage,
      total: itemCount,
      lastPage: 1
    }
  }

  const normalizedPerPage = normalizePerPage(picked.per_page ?? perPage)
  const total = Math.max(0, toPositiveInt(picked.total, itemCount))
  const fallbackLastPage = Math.max(1, Math.ceil(total / normalizedPerPage))
  return {
    page: toPositiveInt(picked.current_page, page),
    perPage: normalizedPerPage,
    total,
    lastPage: toPositiveInt(picked.last_page, fallbackLastPage)
  }
}

function buildPaginatedListResponse(payload, options = {}) {
  const page = toPositiveInt(options.page, 1)
  const perPage = normalizePerPage(options.perPage ?? options.per_page)
  const items = extractList(payload)
  return {
    items,
    pagination: extractPagination(payload, page, perPage, items.length)
  }
}

export async function fetchCourses(options = {}) {
  const page = toPositiveInt(options.page, 1)
  const perPage = normalizePerPage(options.perPage ?? options.per_page)
  const { data } = await http.get("/courses", {
    params: {
      page,
      per_page: perPage
    }
  })
  return buildPaginatedListResponse(data, { page, perPage })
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

export async function fetchBills(options = {}) {
  const page = toPositiveInt(options.page, 1)
  const perPage = normalizePerPage(options.perPage ?? options.per_page)
  const { data } = await http.get("/bills", {
    params: {
      page,
      per_page: perPage
    }
  })
  return buildPaginatedListResponse(data, { page, perPage })
}

export async function createBill(courseId, studentId) {
  const { data } = await http.post("/bills", {
    course_id: courseId,
    student_id: studentId
  })
  return data
}

export async function createOmiseToken(
  publicKey = import.meta.env.VITE_OMISE_PUBLIC_KEY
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
