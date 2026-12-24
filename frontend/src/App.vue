<!-- src/App.vue -->
<script setup>
import { computed, onMounted, provide, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AdminPage from './features/admin/AdminPage.vue'
import LoginPage from './features/auth/LoginPage.vue'
import NotFoundPage from './pages/NotFoundPage.vue'
import Icon from './components/Icon.vue'
import Layout from './features/user/Layout.vue'
import { saveAdminToken, saveToken } from './api/index.js'
import { request } from './api/client.js'

const route = useRoute()
const router = useRouter()

function getLocalUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return null
  }
}

const settings = reactive({
  siteName: 'StudyHub CTU',
  siteTagline: 'Cùng nhau học hỏi, chia sẻ và tiến bộ mỗi ngày.',
  contactEmail: 'admin@ctu.edu.vn',
  maintenanceMode: false,
  maxUploadSizeMB: 15,
  allowedFileTypes: '.pdf, .docx, .txt',
  enableDocPreview: true,
  enableAiAssistant: true,
  maxQuizQuestions: 30,
})
const siteName = computed(() => settings.siteName)
const maintenanceImages = import.meta.glob('./assets/maintenance.{webp,png,jpg,jpeg,svg}', {
  eager: true,
  import: 'default',
  query: '?url',
})
const maintenanceImage = Object.values(maintenanceImages)[0]

const updatedSettings = new Set()
provide('systemSettings', settings)

function applySystemSetting({ key, value }) {
  if (!Object.hasOwn(settings, key)) return
  updatedSettings.add(key)
  settings[key] = value
}

onMounted(async () => {
  try {
    const branding = await request('/api/site-branding', {}, 'none')
    for (const key of Object.keys(settings)) {
      if (!updatedSettings.has(key) && branding?.[key] !== undefined) settings[key] = branding[key]
    }
  } catch {
    // Keep the default name while the settings endpoint is unavailable.
  }
})

const pageTitles = {
  login: 'Đăng nhập',
  forum: 'Bảng tin',
  'document-library': 'Kho tài liệu',
  notifications: 'Thông báo',
  'campus-map': 'Bản đồ',
  'account-settings': 'Cài đặt tài khoản',
}
watch([siteName, () => route.name], ([name, routeName]) => {
  const page = typeof routeName === 'string' && routeName.startsWith('admin')
    ? 'Quản trị'
    : pageTitles[routeName]
  document.title = page ? `${page} | ${name}` : name
}, { immediate: true })

const user = ref(null)
const adminUser = ref(null)
const toast = ref('')
let toastTimer

function showToast(message) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toast.value = '' }, 2600)
}

const isLoginRoute = computed(() => route.name === 'login' || route.path === '/login')
const isAdminRoute = computed(() => typeof route.name === 'string' && route.name.startsWith('admin'))
const isNotFoundRoute = computed(() => route.name === 'not-found')

const canManageDashboard = computed(() =>
  ['admin', 'moderator'].includes(adminUser.value?.role || user.value?.role)
)

function signOutAdmin() {
  saveAdminToken(null)
  adminUser.value = null
  router.replace('/')
  showToast('Đã rời khỏi khu vực quản trị')
}

function signOut() {
  saveToken(null)
  saveAdminToken(null)
  user.value = null
  adminUser.value = null
  localStorage.removeItem('user')
  router.replace('/login')
  showToast('Bạn đã đăng xuất')
}

watch([() => route.name, () => route.fullPath], () => {
  const account = route.name && !isLoginRoute.value ? getLocalUser() : null
  user.value = account
  adminUser.value = ['admin', 'moderator'].includes(account?.role) ? account : null

  if (route.query.adminDenied === '1') {
    const cleanQuery = { ...route.query }
    delete cleanQuery.adminDenied
    router.replace({ query: cleanQuery })
  }
}, { immediate: true })
</script>

<template>
  <!-- 1. TRANG ĐĂNG NHẬP -->
  <LoginPage v-if="isLoginRoute" :site-name="siteName" />

  <main v-else-if="settings.maintenanceMode && user && user.role !== 'admin'" class="maintenance-page"
    aria-labelledby="maintenance-title">
    <div class="maintenance-message">
      <img v-if="maintenanceImage" class="maintenance-image" :src="maintenanceImage" alt="" />
      <div v-else class="maintenance-placeholder" aria-hidden="true">
        <Icon name="settings" :size="76" />
      </div>
      <h1 id="maintenance-title">{{ siteName }} đang bảo trì</h1>
      <p>Vui lòng quay lại sau.</p>
      <button class="primary-button maintenance-logout" type="button" @click="signOut">Đăng xuất</button>
    </div>
  </main>

  <!-- 2. KHU VỰC QUẢN TRỊ ADMIN (SIÊU GỌN) -->
  <AdminPage v-else-if="isAdminRoute && adminUser" :user="adminUser" :site-name="siteName"
    @setting-updated="applySystemSetting" @back="router.push('/')" @logout="signOutAdmin" @toast="showToast" />

  <!-- 3. TRANG 404 NOT FOUND -->
  <NotFoundPage v-else-if="isNotFoundRoute" />

  <!-- 4. KHU VỰC DIỄN ĐÀN SINH VIÊN -->
  <Layout v-else-if="user" :user="user" :site-name="siteName" :can-manage-dashboard="canManageDashboard"
    :api-available="true" @update:user="user = $event" @sign-out="signOut" @toast="showToast" />

  <main v-else class="session-loading">
    <p role="status">Đang xác minh phiên đăng nhập…</p>
  </main>

  <!-- THÔNG BÁO TOAST DÙNG CHUNG -->
  <Transition name="toast-rise">
    <div v-if="toast" class="toast-message" role="status">
      <span class="toast-icon" aria-hidden="true">✓</span>
      {{ toast }}
    </div>
  </Transition>
</template>
<style scoped>
.session-loading {
  display: grid;
  min-height: 100dvh;
  place-items: center;
  color: #315a4a;
}

.maintenance-page {
  display: grid;
  min-height: 100dvh;
  place-items: center;
  padding: 32px 20px;
  text-align: center;
  color: #193b2c;
}

.maintenance-message {
  width: min(100%, 660px);
}

.maintenance-image {
  display: block;
  width: min(100%, 420px);
  max-height: min(36vh, 300px);
  object-fit: contain;
  margin: 0 auto 28px;
}

.maintenance-placeholder {
  display: grid;
  place-items: center;
  width: 150px;
  height: 150px;
  margin: 0 auto 28px;
  border-radius: 40px;
  background: #e0f1e7;
  color: #266448;
}

.maintenance-message h1 {
  margin: 0;
  font-size: clamp(30px, 6vw, 54px);
  line-height: 1.14;
  overflow-wrap: anywhere;
}

.maintenance-message p {
  margin: 14px 0 24px;
  color: #4a6958;
  font-size: clamp(16px, 3vw, 21px);
}

.maintenance-logout {
  min-height: 46px;
  padding-inline: 22px;
  font-size: 15px;
}
</style>
