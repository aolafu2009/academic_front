<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue"
import { useRouter } from "vue-router"
import { logout } from "../services/authApi"
import { clearAuth, getCurrentUser } from "../utils/authStorage"
import { validateCreateCoursePayload } from "../validators/courseValidator"
import {
  createBill,
  createCourse,
  createOmiseToken,
  extractMessage,
  fetchBills,
  fetchCourses,
  payBill,
  searchStudentsByName
} from "../services/eduApi"

const router = useRouter()
const user = getCurrentUser()
const DEFAULT_PAYMENT_PROVIDER = "omise"
const DEFAULT_PER_PAGE = 20
const logoutLoading = ref(false)
const globalMessage = ref("")
const globalError = ref("")

const courses = ref([])
const bills = ref([])
const students = ref([])
const studentsLoading = ref(false)
const studentKeyword = ref("")
const dashboardLoading = ref(false)
const courseActionLoadingId = ref(null)
const billPayLoadingNo = ref("")
const coursePagination = reactive({
  page: 1,
  perPage: DEFAULT_PER_PAGE,
  total: 0,
  lastPage: 1
})
const billPagination = reactive({
  page: 1,
  perPage: DEFAULT_PER_PAGE,
  total: 0,
  lastPage: 1
})
let studentSearchTimer = null
let studentSearchRequestId = 0

const courseForm = reactive({
  course_name: "",
  student_id: "",
  fee: "",
  course_month: "202604"
})

const userType = computed(() => Number(user?.user_type))
const isTeacher = computed(() => userType.value === 2)
const isStudent = computed(() => userType.value === 3)

async function handleLogout() {
  logoutLoading.value = true
  globalError.value = ""

  try {
    await logout()
  } catch (error) {
    globalError.value =
      error?.response?.data?.message || "退出接口调用失败，已清理本地登录信息。"
  } finally {
    clearAuth()
    logoutLoading.value = false
    router.replace("/login")
  }
}

function normalizeAmount(value) {
  const n = Number(value)
  if (Number.isNaN(n)) return value || "-"
  if (n === 0) return "免费"
  return n.toLocaleString("zh-CN")
}

function isFreeCourse(course) {
  return Number(course?.fee) === 0
}

function billStatusText(status) {
  if (Number(status) === 2) return "已支付"
  if (Number(status) === 1) return "待支付"
  return `状态${status ?? "-"}`
}

function getBillNo(bill) {
  return bill.bill_no || bill.billNo || bill.no || `${bill.id || ""}`
}

function formatPaidAt(value) {
  if (!value) return "-"
  const time = new Date(value)
  if (Number.isNaN(time.getTime())) return value
  return time.toLocaleString("zh-CN")
}

function applyPagination(target, pagination) {
  target.page = pagination?.page || 1
  target.perPage = pagination?.perPage || DEFAULT_PER_PAGE
  target.total = Number(pagination?.total || 0)
  target.lastPage = pagination?.lastPage || 1
}

const canPrevCourse = computed(() => coursePagination.page > 1)
const canNextCourse = computed(() => coursePagination.page < coursePagination.lastPage)
const canPrevBill = computed(() => billPagination.page > 1)
const canNextBill = computed(() => billPagination.page < billPagination.lastPage)
const courseById = computed(() => {
  const map = new Map()
  courses.value.forEach((course) => {
    if (course?.id !== undefined && course?.id !== null) {
      map.set(String(course.id), course)
    }
  })
  return map
})

function getBillCourse(bill) {
  if (bill?.course) return bill.course
  const courseId = bill?.course_id ?? bill?.courseId
  if (courseId === undefined || courseId === null) return null
  return courseById.value.get(String(courseId)) || null
}

function getBillCourseName(bill) {
  return getBillCourse(bill)?.course_name || "-"
}

function getBillCourseMonth(bill) {
  return getBillCourse(bill)?.course_month || "-"
}

function getCourseTeacherName(course) {
  if (!course) return "-"
  if (course.teacher?.name) return course.teacher.name
  if (course.teacher_name) return course.teacher_name
  if (course.creator?.name) return course.creator.name
  const teacherId = course.teacher_id ?? course.teacherId ?? course.creator_id
  if (teacherId !== undefined && teacherId !== null) {
    return `ID:${teacherId}`
  }
  return "-"
}

function getBillTeacherName(bill) {
  const course = getBillCourse(bill)
  return getCourseTeacherName(course)
}

async function loadDashboardData() {
  dashboardLoading.value = true
  globalError.value = ""

  try {
    const [courseResult, billResult] = await Promise.all([
      fetchCourses({
        page: coursePagination.page,
        perPage: coursePagination.perPage
      }),
      fetchBills({
        page: billPagination.page,
        perPage: billPagination.perPage
      })
    ])
    courses.value = courseResult.items
    bills.value = billResult.items
    applyPagination(coursePagination, courseResult.pagination)
    applyPagination(billPagination, billResult.pagination)
  } catch (error) {
    globalError.value = extractMessage(error, "加载首页数据失败。")
  } finally {
    dashboardLoading.value = false
  }
}

async function loadStudents(keyword = "") {
  const currentRequestId = ++studentSearchRequestId
  studentsLoading.value = true
  globalError.value = ""

  try {
    const result = await searchStudentsByName(keyword.trim())
    if (currentRequestId === studentSearchRequestId) {
      students.value = result
    }
  } catch (error) {
    if (currentRequestId === studentSearchRequestId) {
      globalError.value = extractMessage(error, "学生列表加载失败。")
    }
  } finally {
    if (currentRequestId === studentSearchRequestId) {
      studentsLoading.value = false
    }
  }
}

async function submitCourse() {
  globalError.value = ""
  globalMessage.value = ""

  try {
    const validation = validateCreateCoursePayload({
      course_name: courseForm.course_name.trim(),
      student_id: courseForm.student_id,
      fee: String(courseForm.fee).trim(),
      course_month: String(courseForm.course_month).trim()
    })
    if (!validation.valid) {
      globalError.value = validation.message
      return
    }

    await createCourse(validation.data)

    globalMessage.value = "课程创建成功。"
    courseForm.course_name = ""
    courseForm.fee = ""
    await loadDashboardData()
  } catch (error) {
    globalError.value = extractMessage(error, "课程创建失败。")
  }
}

async function handleCreateBill(course) {
  const courseId = course?.id
  const studentId = Number(course?.student_id ?? course?.student?.id)
  if (!courseId) return
  if (isFreeCourse(course)) {
    globalError.value = ""
    globalMessage.value = "免费课程无需创建账单。"
    return
  }
  if (!studentId) {
    globalError.value = "课程缺少学生信息，无法创建账单。"
    return
  }

  courseActionLoadingId.value = courseId
  globalError.value = ""
  globalMessage.value = ""

  try {
    await createBill(courseId, studentId)
    globalMessage.value = `课程「${course.course_name || courseId}」账单创建成功。`
    await loadDashboardData()
  } catch (error) {
    globalError.value = extractMessage(error, "创建账单失败。")
  } finally {
    courseActionLoadingId.value = null
  }
}

async function handlePayBill(bill) {
  const billNo = getBillNo(bill)
  if (!billNo) return

  billPayLoadingNo.value = billNo
  globalError.value = ""
  globalMessage.value = ""

  try {
    let omiseToken = ""
    if (DEFAULT_PAYMENT_PROVIDER === "omise") {
      omiseToken = await createOmiseToken()
    }
    await payBill(billNo, DEFAULT_PAYMENT_PROVIDER, omiseToken)
    globalMessage.value = `账单 ${billNo} 支付发起成功。`
    await loadDashboardData()
  } catch (error) {
    globalError.value = extractMessage(error, "账单支付失败。")
  } finally {
    billPayLoadingNo.value = ""
  }
}

async function changeCoursePage(nextPage) {
  if (nextPage < 1 || nextPage > coursePagination.lastPage) return
  coursePagination.page = nextPage
  await loadDashboardData()
}

async function changeBillPage(nextPage) {
  if (nextPage < 1 || nextPage > billPagination.lastPage) return
  billPagination.page = nextPage
  await loadDashboardData()
}

onMounted(async () => {
  await loadDashboardData()
  if (isTeacher.value) {
    await loadStudents()
  }
})

watch(
  studentKeyword,
  (keyword) => {
    if (!isTeacher.value) return

    if (studentSearchTimer) {
      clearTimeout(studentSearchTimer)
    }

    studentSearchTimer = setTimeout(() => {
      loadStudents(keyword)
    }, 300)
  },
  { flush: "post" }
)

onBeforeUnmount(() => {
  if (studentSearchTimer) {
    clearTimeout(studentSearchTimer)
  }
})
</script>

<template>
  <div class="dashboard-wrap">
    <header class="dashboard-header">
      <div>
        <h1 class="dashboard-title">教务系统</h1>
        <p class="user-info">
          当前用户：
          <strong>{{ user?.name || user?.username || "用户" }}</strong>
          （{{ isTeacher ? "老师" : isStudent ? "学生" : "未知角色" }}）
        </p>
      </div>
      <button class="btn btn-danger btn-inline" :disabled="logoutLoading" @click="handleLogout">
        {{ logoutLoading ? "退出中..." : "退出登录" }}
      </button>
    </header>

    <p v-if="globalMessage" class="success">{{ globalMessage }}</p>
    <p v-if="globalError" class="error">{{ globalError }}</p>
    <p v-if="dashboardLoading" class="subtle-text">数据加载中...</p>

    <template v-if="isTeacher">
      <section class="panel">
        <h2 class="panel-title">创建课程</h2>
        <form class="grid-form" @submit.prevent="submitCourse">
          <div class="form-item">
            <label class="form-label" for="course-name">课程名称</label>
            <input
              id="course-name"
              v-model="courseForm.course_name"
              class="form-input"
              placeholder="例如：数学"
              required
            />
          </div>

          <div class="form-item">
            <label class="form-label" for="student-search-inline">学生姓名搜索</label>
            <input
              id="student-search-inline"
              v-model="studentKeyword"
              class="form-input"
              placeholder="输入姓名关键字，例如 任"
            />
            <p v-if="studentsLoading" class="subtle-text">学生搜索中...</p>
          </div>

          <div class="form-item">
            <label class="form-label" for="student-id">选择学生</label>
            <select id="student-id" v-model="courseForm.student_id" class="form-input" required>
              <option disabled value="">请选择学生</option>
              <option v-for="student in students" :key="student.id" :value="student.id">
                {{ student.display_text || `${student.name} (ID: ${student.id})` }}
              </option>
            </select>
            <p v-if="!studentsLoading && !students.length" class="subtle-text">
              未找到匹配学生，请调整关键字后重试。
            </p>
          </div>

          <div class="form-item">
            <label class="form-label" for="fee">费用(单位分)</label>
            <input
              id="fee"
              v-model="courseForm.fee"
              class="form-input"
              placeholder="例如：39900"
              required
            />
          </div>

          <div class="form-item">
            <label class="form-label" for="course-month">课程月份</label>
            <input
              id="course-month"
              v-model="courseForm.course_month"
              class="form-input"
              maxlength="6"
              placeholder="YYYYMM，例如 202604"
              required
            />
          </div>

          <button class="btn btn-primary" type="submit">创建课程</button>
        </form>
      </section>

    </template>

    <section class="panel">
      <h2 class="panel-title">{{ isTeacher ? "课程列表" : isStudent ? "我的课程" : "课程列表" }}</h2>
      <table class="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>课程名称</th>
            <th>老师</th>
            <th>月份</th>
            <th>费用</th>
            <th v-if="isTeacher">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="course in courses" :key="course.id">
            <td>{{ course.id }}</td>
            <td>{{ course.course_name }}</td>
            <td>{{ getCourseTeacherName(course) }}</td>
            <td>{{ course.course_month }}</td>
            <td>{{ normalizeAmount(course.fee) }}</td>
            <td v-if="isTeacher">
              <button
                class="btn btn-primary btn-small"
                :disabled="courseActionLoadingId === course.id || isFreeCourse(course)"
                @click="handleCreateBill(course)"
              >
                {{
                  isFreeCourse(course)
                    ? "无需创建账单"
                    : courseActionLoadingId === course.id
                      ? "创建中..."
                      : "创建账单"
                }}
              </button>
            </td>
          </tr>
          <tr v-if="!courses.length">
            <td :colspan="isTeacher ? 6 : 5" class="empty">暂无课程</td>
          </tr>
        </tbody>
      </table>
      <div class="table-actions">
        <button
          class="btn btn-inline"
          :disabled="dashboardLoading || !canPrevCourse"
          @click="changeCoursePage(coursePagination.page - 1)"
        >
          上一页
        </button>
        <span class="subtle-text">
          第 {{ coursePagination.page }} / {{ coursePagination.lastPage }} 页，共
          {{ coursePagination.total }} 条
        </span>
        <button
          class="btn btn-inline"
          :disabled="dashboardLoading || !canNextCourse"
          @click="changeCoursePage(coursePagination.page + 1)"
        >
          下一页
        </button>
      </div>
    </section>

    <section class="panel">
      <h2 class="panel-title">{{ isTeacher ? "我创建的账单" : isStudent ? "我的账单" : "账单列表" }}</h2>
      <table class="table">
        <thead>
          <tr>
            <th>账单号</th>
            <th>课程</th>
            <th>月份</th>
            <th>金额</th>
            <th>状态</th>
            <th>支付时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="bill in bills" :key="bill.id || getBillNo(bill)">
            <td>{{ getBillNo(bill) || "-" }}</td>
            <td>{{ getBillCourseName(bill) }}</td>
            <td>{{ getBillCourseMonth(bill) }}</td>
            <td>{{ normalizeAmount(bill.amount) }}</td>
            <td>{{ billStatusText(bill.status) }}</td>
            <td>{{ formatPaidAt(bill.paid_at) }}</td>
            <td>
              <button
                v-if="isStudent && Number(bill.status) !== 2 && getBillNo(bill)"
                class="btn btn-primary btn-small"
                :disabled="billPayLoadingNo === getBillNo(bill)"
                @click="handlePayBill(bill)"
              >
                {{ billPayLoadingNo === getBillNo(bill) ? "支付中..." : "去支付" }}
              </button>
              <span v-else class="subtle-text">-</span>
            </td>
          </tr>
          <tr v-if="!bills.length">
            <td colspan="7" class="empty">暂无账单</td>
          </tr>
        </tbody>
      </table>
      <div class="table-actions">
        <button
          class="btn btn-inline"
          :disabled="dashboardLoading || !canPrevBill"
          @click="changeBillPage(billPagination.page - 1)"
        >
          上一页
        </button>
        <span class="subtle-text">
          第 {{ billPagination.page }} / {{ billPagination.lastPage }} 页，共
          {{ billPagination.total }} 条
        </span>
        <button
          class="btn btn-inline"
          :disabled="dashboardLoading || !canNextBill"
          @click="changeBillPage(billPagination.page + 1)"
        >
          下一页
        </button>
      </div>
    </section>
  </div>
</template>
