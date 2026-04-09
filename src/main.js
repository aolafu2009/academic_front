import { createApp } from "vue"
import App from "./App.vue"
import router from "./router"
import { registerGlobalErrorHandlers } from "./plugins/errorHandler"
import "./style.css"

const app = createApp(App)
registerGlobalErrorHandlers(app)
app.use(router).mount("#app")
