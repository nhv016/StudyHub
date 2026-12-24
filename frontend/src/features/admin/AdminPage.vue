<!-- src/features/admin/AdminPage.vue -->
<script setup>
import { computed, ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../../components/Icon.vue'
import AdminOverview from './AdminOverview.vue'
import AdminReportsPage from './AdminReportsPage.vue'
import AdminUsersPage from './AdminUsersPage.vue'
import AdminActivityPage from './AdminActivityPage.vue'
import AdminCategoriesPage from './AdminCategoriesPage.vue'
import AdminSettingsPage from './AdminSettingsPage.vue'
import AdminPostsPage from './AdminPostsPage.vue'
import AdminCommentsPage from './AdminCommentsPage.vue'
import {
    getAdminStats, getAdminReports, getAdminUsers, getAdminAuditLogs,
    updateAdminReport, updateAdminContent, updateUserAdmin
} from '../../api/admin.js'

const props = defineProps({
    user: { type: Object, default: null },
    siteName: String,
})

const emit = defineEmits(['back', 'logout', 'toast', 'setting-updated'])

const route = useRoute()
const router = useRouter()
const topbar = ref(null)
const postsTopbarInset = ref(null)

function alignTopbarToPosts(tableRight) {
    if (!topbar.value) return
    const topbarRight = topbar.value.getBoundingClientRect().right
    postsTopbarInset.value = Math.max(0, topbarRight - tableRight)
}

const postSections = [
    { id: 'all', label: 'Tất cả', type: 'all', icon: 'grid' },
    { id: 'questions', label: 'Hỏi đáp', type: 'Hỏi đáp', icon: 'question' },
    { id: 'discussions', label: 'Thảo luận', type: 'Thảo luận', icon: 'message' },
    { id: 'documents', label: 'Tài liệu', type: 'Tài liệu', icon: 'book' },
]
const activePostSection = computed(() =>
    postSections.find((section) => section.id === route.query.type) ?? postSections[0],
)
const focusedContentId = computed(() => typeof route.query.focus === 'string' ? route.query.focus : '')

// ================= ADMIN DATA STATE =================
const busy = ref(false)
const stats = ref({ users: 0, posts: 0, documents: 0, comments: 0, pendingReports: 0 })

// Reports State
const reports = ref([])
const reportFilters = ref({ search: '', status: 'pending', targetType: 'all' })
const reportPagination = ref({ page: 1, limit: 20, total: 0, totalPages: 0 })
const reportPage = ref(1)

// Hai danh sách giữ bộ lọc và trang riêng khi chuyển mục.
const createUserView = () => ({
    users: [],
    filters: { search: '', role: 'all', status: 'all', userType: 'all' },
    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    page: 1,
})
const userView = ref(createUserView())
const staffView = ref(createUserView())
const isStaffPage = computed(() => route.name === 'admin-staff')
const activeUserView = computed(() => isStaffPage.value ? staffView.value : userView.value)
let refreshSequence = 0

// Activity Logs State
const activityLogs = ref([])
const activityFilters = ref({ search: '', action: 'all', targetType: 'all', actorRole: 'all', dateFrom: '', dateTo: '' })
const activityPagination = ref({ page: 1, limit: 20, total: 0, totalPages: 0 })
const activityPage = ref(1)

// ================= FETCH DATA =================
async function refreshAdminData() {
    const sequence = ++refreshSequence
    const view = activeUserView.value
    busy.value = true
    try {
        const requests = [getAdminStats()]
        const reportsIndex = route.name === 'admin-reports'
            ? requests.push(getAdminReports({ ...reportFilters.value, page: reportPage.value })) - 1
            : -1
        const usersIndex = ['admin-users', 'admin-staff'].includes(route.name)
            ? requests.push(getAdminUsers({
                ...view.filters, page: view.page, scope: isStaffPage.value ? 'management' : 'all',
            })) - 1
            : -1
        const auditIndex = route.name === 'admin-activity'
            ? requests.push(getAdminAuditLogs({ ...activityFilters.value, page: activityPage.value })) - 1
            : -1

        const results = await Promise.all(requests)
        if (sequence !== refreshSequence) return
        stats.value = results[0]

        if (reportsIndex >= 0) {
            reports.value = results[reportsIndex].reports
            reportPagination.value = results[reportsIndex].pagination
        }
        if (usersIndex >= 0) {
            view.pagination = results[usersIndex].pagination
            view.users = results[usersIndex].users
            if (!view.users.length && view.page > 1) {
                view.page = Math.max(1, view.pagination.totalPages)
            }
        }
        if (auditIndex >= 0) {
            activityLogs.value = results[auditIndex].logs
            activityPagination.value = results[auditIndex].pagination
        }
    } catch (error) {
        if (sequence === refreshSequence) emit('toast', error.message || 'Lỗi tải dữ liệu quản trị')
    } finally {
        if (sequence === refreshSequence) busy.value = false
    }
}

async function handleReportStatus(reportId, status) {
    try {
        await updateAdminReport(reportId, status)
        emit('toast', status === 'reviewed' ? 'Báo cáo đã được xem xét.' : 'Báo cáo đã bị từ chối.')
        await refreshAdminData()
    } catch (error) { emit('toast', error.message) }
}

async function handleContentStatus(targetType, targetId, status) {
    try {
        await updateAdminContent(targetType, targetId, status)
        emit('toast', status === 'published' ? 'Nội dung đã được công khai lại.' : 'Nội dung đã được ẩn.')
        await refreshAdminData()
    } catch (error) { emit('toast', error.message) }
}

async function handleUserRole(member, updates) {
    try {
        await updateUserAdmin(member._id, updates)
        emit('toast', 'Cập nhật quyền thành viên thành công.')
        await refreshAdminData()
    } catch (error) { emit('toast', error.message) }
}

onMounted(() => {
    refreshAdminData()
})

watch(
    [() => route.name, reportPage, reportFilters, () => activeUserView.value.page, () => activeUserView.value.filters, activityPage, activityFilters],
    ([routeName], _old, onCleanup) => {
        const activeRoutes = ['admin', 'admin-reports', 'admin-users', 'admin-staff', 'admin-activity']
        if (!activeRoutes.includes(routeName)) return
        const timer = window.setTimeout(() => refreshAdminData(), 250)
        onCleanup(() => window.clearTimeout(timer))
    },
    { deep: true }
)
</script>

<template>
    <div class="admin-shell-fullscreen" :class="{ 'admin-comments-view': route.name === 'admin-comments' }">
        <!-- 1. TOPBAR TRÀN VIỀN 100% -->
        <header ref="topbar" class="admin-topbar-modern" :style="route.name === 'admin-posts' && postsTopbarInset !== null
            ? { '--admin-topbar-end': `${postsTopbarInset}px` } : undefined">
            <div class="topbar-left">
                <a class="brand-link" href="/" @click.prevent="emit('back')">
                    <span class="brand-mark-box">
                        <span></span><span></span><span></span><span></span>
                    </span>
                    <span class="brand-text" :title="siteName">{{ siteName }}</span>
                    <span class="ctu-badge">CTU ADMIN</span>
                </a>
            </div>

            <div class="topbar-right">
                <div class="admin-user-profile-chip">
                    <span class="user-avatar-initials">
                        {{ (props.user?.name || 'QT').slice(0, 2).toUpperCase() }}
                    </span>
                    <div class="user-info-text">
                        <strong class="user-name">{{ props.user?.name || 'Quản trị viên' }}</strong>
                        <small class="user-role-label">{{ props.user?.role === 'admin' ? 'Quản trị viên cấp cao' : 'Kiểm duyệt viên' }}</small>
                    </div>
                </div>

                <div class="topbar-divider"></div>

                <button type="button" class="btn-topbar-back" @click="emit('back')">
                    <Icon name="arrow" :size="14" style="transform: rotate(180deg);" />
                    <span>Về diễn đàn</span>
                </button>

                <button type="button" class="btn-topbar-logout" title="Đăng xuất khỏi Admin" @click="emit('logout')">
                    <Icon name="close" :size="15" />
                    <span>Đăng xuất</span>
                </button>
            </div>
        </header>

        <!-- 2. WORKSPACE: SIDEBAR SÁT LỀ TRÁI 100% -->
        <div class="admin-main-workspace">
            <!-- SIDEBAR DÍNH CHẶT MÉP TRÁI -->
            <aside class="admin-sidebar-docked">
                <div class="sidebar-category-tag">TRUNG TÂM ĐIỀU HÀNH</div>

                <nav class="sidebar-menu-list">
                    <button type="button" class="nav-btn" :class="{ active: route.name === 'admin' }"
                        @click="router.push('/admin')">
                        <Icon name="grid" :size="18" />
                        <span>Tổng quan</span>
                    </button>

                    <button type="button" class="nav-btn" :class="{ active: route.name === 'admin-posts' }"
                        @click="router.push('/admin/posts')">
                        <Icon name="chat" :size="18" />
                        <span>Quản lý bài viết</span>
                    </button>

                    <div class="post-submenu" role="group" aria-label="Loại bài viết">
                        <RouterLink v-for="section in postSections" :key="section.id" custom v-slot="{ href, navigate }"
                            :to="{ name: 'admin-posts', query: section.id === 'all' ? {} : { type: section.id } }">
                            <a :href="href" class="nav-btn post-submenu-link" @click="navigate"
                                :class="{ active: route.name === 'admin-posts' && activePostSection.id === section.id }"
                                :aria-current="route.name === 'admin-posts' && activePostSection.id === section.id ? 'page' : undefined">
                                <Icon :name="section.icon" :size="15" />
                                <span>{{ section.label }}</span>
                            </a>
                        </RouterLink>
                    </div>

                    <button type="button" class="nav-btn" :class="{ active: route.name === 'admin-comments' }"
                        @click="router.push({ name: 'admin-comments' })">
                        <Icon name="message" :size="18" />
                        <span>Quản lý bình luận</span>
                    </button>

                    <button type="button" class="nav-btn" :class="{ active: route.name === 'admin-reports' }"
                        @click="router.push('/admin/reports')">
                        <Icon name="flag" :size="18" />
                        <span>Xử lý báo cáo</span>
                        <b v-if="stats.pendingReports" class="sidebar-alert-pill">{{ stats.pendingReports }}</b>
                    </button>

                    <div v-if="props.user?.role === 'admin'" class="sidebar-menu-divider"></div>
                    <div v-if="props.user?.role === 'admin'" class="sidebar-category-tag sub">QUẢN TRỊ TỔ CHỨC</div>

                    <button v-if="props.user?.role === 'admin'" type="button" class="nav-btn"
                        :class="{ active: route.name === 'admin-users' }" @click="router.push('/admin/users')">
                        <Icon name="users" :size="18" />
                        <span>Người dùng</span>
                    </button>

                    <button v-if="props.user?.role === 'admin'" type="button" class="nav-btn"
                        :class="{ active: isStaffPage }" @click="router.push({ name: 'admin-staff' })">
                        <Icon name="lock" :size="18" />
                        <span>Nhân viên</span>
                    </button>

                    <button v-if="props.user?.role === 'admin'" type="button" class="nav-btn"
                        :class="{ active: route.name === 'admin-categories' }"
                        @click="router.push('/admin/categories')">
                        <Icon name="book" :size="18" />
                        <span>Chuyên khoa CTU</span>
                    </button>

                    <button v-if="props.user?.role === 'admin'" type="button" class="nav-btn"
                        :class="{ active: route.name === 'admin-activity' }" @click="router.push('/admin/activity')">
                        <Icon name="history" :size="18" />
                        <span>Nhật ký kiểm toán</span>
                    </button>

                    <button v-if="props.user?.role === 'admin'" type="button" class="nav-btn"
                        :class="{ active: route.name === 'admin-settings' }" @click="router.push('/admin/settings')">
                        <Icon name="settings" :size="18" />
                        <span>Cài đặt hệ thống</span>
                    </button>
                </nav>

                <!-- Footer Sidebar -->
                <div class="sidebar-bottom-status">
                    <span class="live-pulse-dot"></span>
                    <span>Máy chủ {{ siteName }} · <b>Sẵn sàng</b></span>
                </div>
            </aside>

            <!-- 3. NỘI DUNG CHÍNH (CONTENT AREA) -->
            <main class="admin-content-viewport">
                <!-- Router Page Display -->
                <AdminOverview v-if="route.name === 'admin'" :stats="stats" :busy="busy" @refresh="refreshAdminData"
                    @navigate="router.push($event)" />

                <AdminReportsPage v-else-if="route.name === 'admin-reports'" :reports="reports"
                    :pagination="reportPagination" :filters="reportFilters" :busy="busy"
                    @update:filters="reportFilters = $event; reportPage = 1" @report-status="handleReportStatus"
                    @content-status="handleContentStatus" @refresh="refreshAdminData" @page="reportPage = $event" />

                <AdminUsersPage v-else-if="route.name === 'admin-users' || isStaffPage"
                    :scope="isStaffPage ? 'management' : 'all'" :users="activeUserView.users"
                    :pagination="activeUserView.pagination" :filters="activeUserView.filters" :busy="busy"
                    :current-user-id="String(user?.id || user?._id || '')"
                    @update:filters="activeUserView.filters = $event; activeUserView.page = 1"
                    @user-update="handleUserRole" @refresh="refreshAdminData" @page="activeUserView.page = $event" />

                <AdminActivityPage v-else-if="route.name === 'admin-activity'" :logs="activityLogs"
                    :pagination="activityPagination" :filters="activityFilters" :busy="busy"
                    @update:filters="activityFilters = $event; activityPage = 1" @refresh="refreshAdminData"
                    @page="activityPage = $event" />

                <AdminPostsPage v-else-if="route.name === 'admin-posts'" :key="`posts-${focusedContentId}`"
                    :type="activePostSection.type" :focus-id="focusedContentId" @toast="emit('toast', $event)"
                    @table-edge-change="alignTopbarToPosts" />
                <AdminCommentsPage v-else-if="route.name === 'admin-comments'" :key="`comments-${focusedContentId}`"
                    :focus-id="focusedContentId" @toast="emit('toast', $event)" />
                <AdminCategoriesPage v-else-if="route.name === 'admin-categories'" />
                <AdminSettingsPage v-else-if="route.name === 'admin-settings'"
                    @setting-updated="emit('setting-updated', $event)" />
            </main>
        </div>
    </div>
</template>

<style scoped>
/* SHELL TOÀN MÀN HÌNH - KHÔNG MAX-WIDTH, KHÔNG MARGIN AUTO */
.admin-shell-fullscreen {
    min-height: 100vh;
    width: 100vw;
    max-width: 100% !important;
    display: flex;
    flex-direction: column;
    background: #f8fafc;
    color: #1e293b;
    margin: 0 !important;
    padding: 0 !important;
}

/* TOPBAR TRÀN VIỀN 100% */
.admin-topbar-modern {
    height: 64px;
    width: 100%;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-inline: 24px var(--admin-topbar-end, 24px);
    position: sticky;
    top: 0;
    z-index: 50;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}

.topbar-left {
    display: flex;
    align-items: center;
}

.brand-link {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
}

.brand-mark-box {
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: #10b981;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2.5px;
    padding: 6.5px;
}

.brand-mark-box span {
    border-radius: 2px;
    background: #d1fae5;
}

.brand-text {
    font-size: 18px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.5px;
}

.brand-text {
    max-width: clamp(95px, 24vw, 280px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ctu-badge {
    background: #eff6ff;
    color: #2563eb;
    border: 1px solid #bfdbfe;
    padding: 2px 7px;
    border-radius: 5px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.5px;
}

.topbar-right {
    display: flex;
    align-items: center;
    gap: 12px;
}

.admin-user-profile-chip {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
}

.user-avatar-initials {
    width: 30px;
    height: 30px;
    border-radius: 7px;
    background: linear-gradient(135deg, #3b82f6, #1d4ed8);
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}

.user-info-text {
    display: flex;
    flex-direction: column;
}

.user-name {
    font-size: 13px;
    color: #0f172a;
    line-height: 1.2;
}

.user-role-label {
    font-size: 11px;
    color: #64748b;
}

.topbar-divider {
    height: 24px;
    width: 1px;
    background: #e2e8f0;
}

.btn-topbar-back,
.btn-topbar-logout {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 13px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    transition: all 0.15s ease;
}

.btn-topbar-back:hover {
    background: #f1f5f9;
    color: #0f172a;
    border-color: #94a3b8;
}

.btn-topbar-logout {
    border-color: #fecaca;
    color: #dc2626;
    background: #fffafa;
}

.btn-topbar-logout:hover {
    background: #fee2e2;
    border-color: #f87171;
}

/* ======================================================== */
/* 2. WORKSPACE: SIDEBAR SÁT MÉP TRÁI TUYỆT ĐỐI             */
/* ======================================================== */
.admin-main-workspace {
    display: flex !important;
    width: 100vw !important;
    max-width: 100% !important;
    min-height: calc(100vh - 64px);
    margin: 0 !important;
    /* Xóa bỏ margin: 0 auto cũ */
    padding: 0 !important;
}

/* SIDEBAR DÍNH CHẶT MÉP LỀ TRÁI */
.admin-sidebar-docked {
    width: 250px !important;
    min-width: 250px !important;
    background: #ffffff !important;
    border-right: 1px solid #e2e8f0 !important;
    position: sticky !important;
    top: 64px !important;
    height: calc(100vh - 64px) !important;
    display: flex !important;
    flex-direction: column !important;
    padding: 20px 12px 16px !important;
    margin: 0 !important;
    box-sizing: border-box;
    overflow-y: auto;
}

.sidebar-category-tag {
    font-size: 10px;
    font-weight: 800;
    color: #94a3b8;
    letter-spacing: 0.8px;
    padding: 0 10px;
    margin-bottom: 8px;
}

.sidebar-category-tag.sub {
    margin-top: 6px;
}

.sidebar-menu-divider {
    height: 1px;
    background: #f1f5f9;
    margin: 8px 10px 10px 10px;
}

.sidebar-menu-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.nav-btn {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 12px;
    border-radius: 8px;
    border: none;
    background: transparent;
    color: #475569;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
    transition: all 0.15s ease;
}

.nav-btn svg {
    color: #64748b;
    flex-shrink: 0;
    transition: color 0.15s;
}

.nav-btn:hover {
    background: #f1f5f9;
    color: #0f172a;
}

.nav-btn:hover svg {
    color: #2563eb;
}

/* KHI TAB ĐƯỢC CHỌN (ACTIVE) */
.nav-btn.active {
    background: #eff6ff !important;
    color: #2563eb !important;
    font-weight: 700 !important;
    position: relative;
}

.nav-btn.active svg {
    color: #2563eb !important;
}

.post-submenu {
    display: grid;
    gap: 2px;
    margin: 0 0 4px 20px;
    padding-inline-start: 8px;
    border-inline-start: 1px solid #e2e8f0;
}

.post-submenu-link {
    padding-block: 7px;
    font-size: 13px;
    text-decoration: none;
    box-sizing: border-box;
}

.sidebar-alert-pill {
    background: #ef4444;
    color: #ffffff;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    margin-left: auto;
    line-height: 1;
}

.sidebar-bottom-status {
    margin-top: auto;
    padding: 14px 10px 4px;
    border-top: 1px solid #f1f5f9;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: #64748b;
}

.live-pulse-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #10b981;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.2);
}

/* ======================================================== */
/* 3. KHU VỰC NỘI DUNG (CONTENT VIEWPORT)                    */
/* ======================================================== */
.admin-content-viewport {
    flex: 1 !important;
    min-width: 0 !important;
    background: #f8fafc !important;
    padding: 14px 28px 48px 16px !important;
    overflow-y: auto;
    box-sizing: border-box;
}

:global(html:has(.admin-shell-fullscreen)) {
    scrollbar-gutter: stable;
}

.admin-content-viewport> :deep(.admin-shell) {
    margin-inline-start: 0;
    padding-block-start: 0;
    padding-inline-start: 0;
}

.admin-content-viewport> :deep(.admin-shell:has(.top-pagination-bar) > :is(.admin-header-row, .metrics-grid, .section-tabs, .admin-alert-error)) {
    margin-block-end: 8px;
}

.admin-content-viewport :deep(.top-pagination-bar ~ .filter-bar) {
    padding-block: 8px;
    row-gap: 8px;
}

.admin-content-viewport :deep(.top-pagination-bar ~ .user-type-tabs) {
    padding-block-start: 8px;
}

@media (max-width: 760px) {
    .admin-comments-view .admin-main-workspace {
        flex-direction: column;
    }

    .admin-comments-view .admin-topbar-modern {
        padding-inline: 12px;
        gap: 6px;
    }

    .admin-comments-view .topbar-right {
        gap: 6px;
    }

    .admin-comments-view .admin-topbar-modern button {
        padding-inline: 7px;
        white-space: nowrap;
    }

    .admin-comments-view .admin-sidebar-docked {
        position: static !important;
        width: 100% !important;
        min-width: 0 !important;
        height: auto !important;
        padding: 6px 10px !important;
        border-right: 0 !important;
        border-bottom: 1px solid #e2e8f0;
        overflow: visible;
    }

    .admin-comments-view :is(.sidebar-category-tag, .sidebar-menu-divider, .sidebar-bottom-status) {
        display: none;
    }

    .admin-comments-view .sidebar-menu-list {
        flex-direction: row;
        overflow-x: auto;
        scrollbar-width: thin;
    }

    .admin-comments-view .post-submenu {
        display: contents;
    }

    .admin-comments-view .nav-btn {
        width: auto;
        min-height: 36px;
        flex: 0 0 auto;
        gap: 6px;
        padding: 6px 9px;
        white-space: nowrap;
    }

    .admin-comments-view .admin-content-viewport {
        padding: 12px 12px 24px !important;
    }
}

@media (max-width: 570px) {
    .admin-comments-view :is(.ctu-badge, .topbar-divider, .admin-user-profile-chip) {
        display: none;
    }

    .admin-comments-view .brand-link {
        gap: 6px;
    }

    .admin-comments-view .brand-text {
        font-size: 15px;
        max-width: 30vw;
    }
}
</style>
