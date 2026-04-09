function isYYYYMM(value) {
  return /^[0-9]{6}$/.test(value)
}

export function validateCreateCoursePayload(raw = {}) {
  const course_name = String(raw.course_name || "").trim()
  if (!course_name) {
    return { valid: false, message: "课程名称不能为空。" }
  }

  const student_id = Number(raw.student_id)
  if (!Number.isInteger(student_id) || student_id <= 0) {
    return { valid: false, message: "请选择有效的学生。" }
  }

  const fee = String(raw.fee || "").trim()
  if (!/^[0-9]+$/.test(fee)) {
    return { valid: false, message: "费用必须是数字（单位分）。" }
  }

  const course_month = String(raw.course_month || "").trim()
  if (!isYYYYMM(course_month)) {
    return { valid: false, message: "课程月份格式必须是 YYYYMM。" }
  }

  return {
    valid: true,
    message: "",
    data: {
      course_name,
      student_id,
      // backward compatible: current backend may still read this typo field
      studet_id: student_id,
      fee,
      course_month
    }
  }
}
