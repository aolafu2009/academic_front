import { createRouter, createWebHistory } from "vue-router"
import HomeView from "../views/HomeView.vue"
import LoginView from "../views/LoginView.vue"
import { getAccessToken } from "../utils/authStorage"

const routes = [
  {
    path: "/",
    name: "home",
    component: HomeView,
    meta: { requiresAuth: true }
  },
  {
    path: "/login",
    name: "login",
    component: LoginView,
    meta: { guestOnly: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const hasToken = Boolean(getAccessToken())

  if (to.meta.requiresAuth && !hasToken) {
    return { name: "login" }
  }

  if (to.meta.guestOnly && hasToken) {
    return { name: "home" }
  }

  return true
})

export default router
