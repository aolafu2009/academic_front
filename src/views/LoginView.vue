<script setup>
import { reactive, ref } from "vue"
import { useRouter } from "vue-router"
import { login } from "../services/authApi"
import { saveAuth } from "../utils/authStorage"
import { validateLoginPayload } from "../validators/authValidator"

const router = useRouter()

const form = reactive({
  username: "",
  password: ""
})

const loading = ref(false)
const errorMessage = ref("")

async function handleLogin() {
  errorMessage.value = ""
  loading.value = true

  try {
    const validation = validateLoginPayload({
      username: form.username.trim(),
      password: form.password
    })
    if (!validation.valid) {
      errorMessage.value = validation.message
      return
    }

    const response = await login(validation.data)

    saveAuth(response)
    router.replace("/")
  } catch (error) {
    errorMessage.value =
      error?.response?.data?.message || "登录失败，请检查账号密码或接口服务。"
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page-wrap">
    <div class="card">
      <h1 class="title">教务系统登录</h1>
      <form @submit.prevent="handleLogin">
        <div class="form-item">
          <label class="form-label" for="username">账号</label>
          <input
            id="username"
            v-model="form.username"
            class="form-input"
            autocomplete="username"
            placeholder="请输入账号"
            required
          />
        </div>

        <div class="form-item">
          <label class="form-label" for="password">密码</label>
          <input
            id="password"
            v-model="form.password"
            class="form-input"
            type="password"
            autocomplete="current-password"
            placeholder="请输入密码"
            required
          />
        </div>

        <p v-if="errorMessage" class="error">{{ errorMessage }}</p>

        <button class="btn btn-primary" type="submit" :disabled="loading">
          {{ loading ? "登录中..." : "登录" }}
        </button>
      </form>
    </div>
  </div>
</template>
