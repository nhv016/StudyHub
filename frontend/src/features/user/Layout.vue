<!-- src/features/user/Layout.vue -->
<script setup>
import { computed, defineAsyncComponent, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../../components/Icon.vue'
import BaseModal from '../../components/BaseModal.vue'
import CommunityStats from './CommunityStats.vue'
import TrendingCourses from './TrendingCourses.vue'
import DocumentLibrary from './documents/DocumentLibrary.vue'
import NotificationsPage from './NotificationsPage.vue'
import BackNavButton from './BackNavButton.vue'
import { request } from '../../api/client.js'
import { getFavoriteTopics, saveFavoriteTopics as saveAccountFavoriteTopics } from '../../api/account.js'
import Feed from './Feed.vue'
// 👉 ĐÃ BỎ: AuthModal (Không dùng modal popup cũ nữa)
import PostModal from './posts/PostModal.vue'
import PostEditModal from './posts/PostEditModal.vue'
import PostEditHistoryModal from './posts/PostEditHistoryModal.vue'
import ReportModal from './ReportModal.vue'
import CommentsModal from './comments/CommentsModal.vue'
import AiModal from './AiModal.vue'
import VoiceSearchModal from './VoiceSearchModal.vue'
import PostDetailPage from './posts/PostDetailPage.vue'
import { getStudentNumber } from '../../utils/formatters.js'
import HeroBanner from './HeroBanner.vue'
import {
    createComment, createPost as savePost,
    getSavedItems, loadComments, loadFeed,
    toggleInteraction, uploadDocument,
    deletePost,
    getPostById,
    colorFor,
    getCategories // 👈 Thêm hàm này
} from '../../api/index.js'

const AccountSettingsPage = defineAsyncComponent(() => import('./AccountSettingsPage.vue'))
const CampusMapPage = defineAsyncComponent(() => import('./CampusMapPage.vue'))

const activeCategoryColor = computed(() => {
    if (!activeCategory.value || activeCategory.value === 'Tất cả') return '#10b981'
    return activeCategoryObj.value?.color || '#10b981'
})

// Chỉ hiện ảnh khi Admin đã thêm bannerUrl cho chuyên khoa này
const activeCategoryBanner = computed(() => {
    if (!activeCategory.value || activeCategory.value === 'Tất cả') return ''
    return activeCategoryObj.value?.bannerUrl?.trim() || ''
})

const props = defineProps({
    user: { type: Object, default: null },
    siteName: String,
    canManageDashboard: { type: Boolean, default: false },
    apiAvailable: { type: Boolean, default: false },
})

const currentStudentNumber = computed(() => getStudentNumber(props.user))
const accountSubtitle = computed(() => {
    if (!props.user) return 'Tài khoản CTU'
    if (currentStudentNumber.value) return `MSSV: ${currentStudentNumber.value}`
    if (props.user.role === 'admin') return 'Quản trị viên'
    if (props.user.role === 'moderator') return 'Kiểm duyệt viên'
    return props.user.userType === 'ctu_personnel' ? 'Cán bộ CTU' : 'Sinh viên CTU'
})

const emit = defineEmits(['update:user', 'sign-out', 'toast'])

const router = useRouter()
const systemSettings = inject('systemSettings')

// Dữ liệu danh mục lấy động từ MongoDB
const dbCategories = ref([])

// Danh sách danh mục: Mới nhất xếp từ trái qua phải (ngay sau 'Tất cả')
const categories = computed(() => {
    // Sắp xếp mới nhất lên đầu từ trái sang phải
    const sorted = [...dbCategories.value].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    return ['Tất cả', ...sorted.map((c) => c.name)]
})

// 👉 THÊM BIẾN MÀU NÀY NGAY TRÊN TOPICS:
const topicColors = ['topic-green', 'topic-orange', 'topic-blue', 'topic-yellow', 'topic-purple']

const MAX_FAVORITE_TOPICS = 3
const favoriteTopicIds = ref([])
const favoriteTopicDraft = ref([])
const favoriteTopicLoading = ref(false)
const favoriteTopicSaving = ref(false)
const favoriteTopicLoaded = ref(false)
const favoriteTopicError = ref('')
const favoriteTopicAccount = computed(() => props.user?.id || props.user?._id)
let favoriteTopicRequest = 0

async function loadFavoriteTopics() {
    const requestId = ++favoriteTopicRequest
    const account = favoriteTopicAccount.value
    favoriteTopicError.value = ''
    favoriteTopicLoaded.value = false
    favoriteTopicLoading.value = false
    if (!account || !props.apiAvailable) return

    favoriteTopicLoading.value = true
    try {
        const { topicIds } = await getFavoriteTopics()
        if (requestId !== favoriteTopicRequest) return
        favoriteTopicIds.value = topicIds ?? []
        if (modal.value === 'favorite-topics') {
            favoriteTopicDraft.value = dbCategories.value.length
                ? favoriteTopics.value.map(category => category._id)
                : favoriteTopicIds.value.slice()
        }
        favoriteTopicLoaded.value = true
    } catch (error) {
        if (requestId === favoriteTopicRequest) favoriteTopicError.value = error.message
    } finally {
        if (requestId === favoriteTopicRequest) favoriteTopicLoading.value = false
    }
}

watch(favoriteTopicAccount, () => {
    favoriteTopicIds.value = []
    favoriteTopicDraft.value = []
    favoriteTopicSaving.value = false
    void loadFavoriteTopics()
}, { immediate: true, flush: 'sync' })

watch(() => props.apiAvailable, (available) => {
    if (available && favoriteTopicAccount.value && !favoriteTopicLoaded.value && !favoriteTopicLoading.value) {
        void loadFavoriteTopics()
    }
})

const favoriteTopics = computed(() => favoriteTopicIds.value
    .map((id) => dbCategories.value.find((category) => category._id === id))
    .filter(Boolean))

function openFavoriteTopics() {
    if (!favoriteTopicAccount.value) return requireLogin('Vui lòng đăng nhập để lưu chủ đề yêu thích.')
    favoriteTopicDraft.value = favoriteTopics.value.map(category => category._id)
    modal.value = 'favorite-topics'
    if (favoriteTopicAccount.value && !favoriteTopicLoaded.value && !favoriteTopicLoading.value) {
        void loadFavoriteTopics()
    }
}

async function saveFavoriteTopics() {
    if (favoriteTopicLoading.value || favoriteTopicSaving.value || !favoriteTopicLoaded.value) return
    const account = favoriteTopicAccount.value
    if (!account) return
    const selected = favoriteTopicDraft.value
        .filter(id => dbCategories.value.some(category => category._id === id))
        .slice(0, MAX_FAVORITE_TOPICS)
    favoriteTopicSaving.value = true
    favoriteTopicError.value = ''
    try {
        const { topicIds } = await saveAccountFavoriteTopics(selected)
        if (account !== favoriteTopicAccount.value) return
        favoriteTopicIds.value = topicIds
        if (modal.value === 'favorite-topics') modal.value = ''
    } catch (error) {
        if (account === favoriteTopicAccount.value) favoriteTopicError.value = error.message
    } finally {
        if (account === favoriteTopicAccount.value) favoriteTopicSaving.value = false
    }
}

// ==========================================
// 👉 BẢNG MÀU TỰ ĐỘNG ĐỔI THEO TỪNG CHUYÊN KHOA CTU
// ==========================================
const facultyThemeMap = {
    'Tất cả': { bg: 'transparent', border: 'transparent' },
    'Trường Công nghệ Thông tin & TT': { bg: 'rgba(16, 185, 129, 0.05)', border: 'rgba(16, 185, 129, 0.2)' },
    'Cong nghe web': { bg: 'rgba(16, 185, 129, 0.06)', border: 'rgba(16, 185, 129, 0.2)' },
    'Trường Kinh tế': { bg: 'rgba(37, 99, 235, 0.05)', border: 'rgba(37, 99, 235, 0.2)' },
    'Trường Bách khoa': { bg: 'rgba(2, 132, 199, 0.05)', border: 'rgba(2, 132, 199, 0.2)' },
    'Trường Nông nghiệp': { bg: 'rgba(202, 138, 4, 0.05)', border: 'rgba(202, 138, 4, 0.2)' },
    'Trường Thủy sản': { bg: 'rgba(8, 145, 178, 0.05)', border: 'rgba(8, 145, 178, 0.2)' },
    'Trường Sư phạm': { bg: 'rgba(192, 38, 211, 0.05)', border: 'rgba(192, 38, 211, 0.2)' },
    'Trường Khoa học Tự nhiên': { bg: 'rgba(13, 148, 136, 0.05)', border: 'rgba(13, 148, 136, 0.2)' },
    'Khoa Luật': { bg: 'rgba(220, 38, 38, 0.05)', border: 'rgba(220, 38, 38, 0.2)' },
    'Khoa Ngoại ngữ': { bg: 'rgba(124, 58, 237, 0.05)', border: 'rgba(124, 58, 237, 0.2)' },
    'Khoa Khoa học Chính trị': { bg: 'rgba(225, 29, 72, 0.05)', border: 'rgba(225, 29, 72, 0.2)' },
    'Khoa KH Xã hội & Nhân văn': { bg: 'rgba(234, 88, 12, 0.05)', border: 'rgba(234, 88, 12, 0.2)' },
    'Khoa Môi trường & TNTN': { bg: 'rgba(22, 163, 74, 0.05)', border: 'rgba(22, 163, 74, 0.2)' },
    'Khoa Phát triển Nông thôn': { bg: 'rgba(101, 163, 13, 0.05)', border: 'rgba(101, 163, 13, 0.2)' },
    'Khoa Giáo dục Thể chất': { bg: 'rgba(217, 119, 6, 0.05)', border: 'rgba(217, 119, 6, 0.2)' },
    'Viện CN Sinh học & Thực phẩm': { bg: 'rgba(15, 118, 110, 0.05)', border: 'rgba(15, 118, 110, 0.2)' },
    'Viện Nghiên cứu Phát triển ĐBSCL': { bg: 'rgba(71, 85, 105, 0.05)', border: 'rgba(71, 85, 105, 0.2)' }
}

// Tính toán màu nền của phần giữa trang theo danh mục đang chọn
const activeThemeStyle = computed(() => {
    // Tìm màu trong bảng hoặc tìm màu được lưu trong CSDL
    const foundInDb = dbCategories.value.find((c) => c.name === activeCategory.value)
    if (foundInDb && foundInDb.color) {
        return {
            backgroundColor: `${foundInDb.color}0D`, // Thêm 5% opacity
            borderColor: `${foundInDb.color}33`,
        }
    }

    const theme = facultyThemeMap[activeCategory.value] || { bg: 'transparent', border: 'transparent' }
    return {
        backgroundColor: theme.bg,
        borderColor: theme.border,
    }
})

// Hàm tải danh mục từ máy chủ
async function fetchCategoriesData() {
    if (!props.apiAvailable) return
    try {
        const res = await getCategories()
        if (Array.isArray(res) && res.length) {
            dbCategories.value = res
        }
    } catch (e) {
        console.warn('Lỗi tải danh mục từ CSDL:', e.message)
    }
}

const posts = ref([])
const activeNav = ref('Bảng tin')
const activeCategory = ref('Tất cả')
const search = ref('')
const librarySearch = ref('')
const sortBy = ref('newest')
const selectedPost = ref(null)
let feedScrollBeforeDetail = null

watch(() => selectedPost.value?.id, async (postId, previousId, onCleanup) => {
    if (postId && !previousId) feedScrollBeforeDetail = window.scrollY

    const targetY = postId ? 0 : feedScrollBeforeDetail ?? 0
    if (!postId) feedScrollBeforeDetail = null

    // Đợi bảng tin và chi tiết đổi chỗ trong DOM rồi mới đặt vị trí cuộn.
    let cancelled = false
    onCleanup(() => { cancelled = true })
    await nextTick()
    if (!cancelled) window.scrollTo({ top: targetY, left: 0, behavior: 'instant' })
})


// 👉 Trạng thái xem bài chờ duyệt & Đếm số bài pending của user
const isViewingPending = ref(false)

const pendingPostsCount = computed(() => {
    if (!props.user) return 0
    return posts.value.filter((p) => p.status === 'pending').length
})

// 👉 THÊM ĐOẠN WATCH NÀY NGAY PHÍA DƯỚI:
watch(pendingPostsCount, (newCount) => {
    // Khi không còn bài chờ duyệt nào mà bộ lọc vẫn đang bật -> Tự động tắt và về bảng tin
    if (newCount === 0 && isViewingPending.value) {
        isViewingPending.value = false
    }
})

const welcomeRowRef = ref(null)
let savedScrollBeforeSearch = null

// Nhảy lập tức lấy chữ "Cộng đồng học tập" làm mốc trên (ngay dưới Topbar)
function scrollToAnchorTop(behavior = 'instant') {
    const el = welcomeRowRef.value
    if (!el) {
        window.scrollTo({ top: 0, left: 0, behavior })
        return
    }
    const topbarHeight = document.querySelector('.topbar')?.offsetHeight || 76
    const rect = el.getBoundingClientRect()
    // Trừ thêm 24px để giữ khoảng thở phía trên chữ "Cộng đồng học tập"
    const targetY = Math.max(0, window.scrollY + rect.top - topbarHeight - 24)
    window.scrollTo({ top: targetY, left: 0, behavior })
}

async function openCommunity() {
    if (route.name !== 'forum') {
        await router.push({ name: 'forum' })
        if (route.name !== 'forum') return
    }
    navigateTo('Bảng tin')
    isViewingPending.value = false
    await nextTick()
    scrollToAnchorTop(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
}

function handleSortChange(nextSort) {
    sortBy.value = nextSort
    if (!selectedPost.value) {
        scrollToAnchorTop()
    }
}

// Chuyển đổi tag Danh mục, Tab menu hoặc Chờ duyệt -> nhảy lập tức lên mốc "Cộng đồng học tập"
watch([activeCategory, activeNav, isViewingPending], () => {
    savedScrollBeforeSearch = null
    if (!selectedPost.value) {
        scrollToAnchorTop()
    }
})

// Tìm kiếm: lưu vị trí cuộn cũ khi bắt đầu gõ -> nhảy lên mốc trên; xóa hết từ khóa -> về lại chỗ cũ
watch(search, async (newVal, oldVal) => {
    if (selectedPost.value) return

    const newTrim = String(newVal || '').trim()
    const oldTrim = String(oldVal || '').trim()

    if (!oldTrim && newTrim) {
        savedScrollBeforeSearch = window.scrollY
        scrollToAnchorTop()
        return
    }

    if (oldTrim && newTrim) {
        scrollToAnchorTop()
        return
    }

    if (oldTrim && !newTrim) {
        const restoreY = savedScrollBeforeSearch
        savedScrollBeforeSearch = null
        if (restoreY !== null && restoreY > 0) {
            await nextTick()
            window.scrollTo({ top: restoreY, left: 0, behavior: 'instant' })
        }
    }
})

// Voice Search Modal State
const isVoiceOpen = ref(false)

// Modals & States
const modal = ref('')

function openAi() {
    if (!systemSettings.enableAiAssistant) return triggerToast('Trợ lý AI đang tạm tắt.')
    modal.value = 'ai'
}
watch(dbCategories, (categories) => {
    if (modal.value === 'favorite-topics') {
        favoriteTopicDraft.value = favoriteTopicDraft.value.filter(id => categories.some(category => category._id === id))
    }
})
const liked = ref([])
const saved = ref([])
const commentPost = ref(null)
const comments = ref([])
const commentBusy = ref(false)

const route = useRoute()
const isDocumentLibrary = computed(() => route.name === 'document-library')
const isNotificationsPage = computed(() => route.name === 'notifications')
const isCampusMap = computed(() => route.name === 'campus-map')
const isAccountSettings = computed(() => route.name === 'account-settings')
const isCenterPage = computed(() => isDocumentLibrary.value || isNotificationsPage.value || isCampusMap.value || isAccountSettings.value)
const showCampusMap = computed(() => isCampusMap.value && !selectedPost.value)
const campusMapPage = ref(null)
const campusMapVisited = ref(false)
const campusSharing = ref(false)

watch(showCampusMap, (show) => {
    if (show) campusMapVisited.value = true
}, { immediate: true })

watch(() => route.name, () => {
    window.scrollTo({ top: 0, behavior: 'instant' })
})

function toSlug(str = '') {
    return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

function getSlugForCategory(categoryName) {
    if (!categoryName || categoryName === 'Tất cả') return ''
    const found = dbCategories.value.find((c) => c.name === categoryName)
    return found?.slug || toSlug(categoryName)
}

function getCategoryBySlug(slug) {
    if (!slug) return 'Tất cả'
    const cleanSlug = String(slug).trim().toLowerCase()
    const foundDb = dbCategories.value.find(
        (c) => String(c.slug || '').toLowerCase() === cleanSlug || toSlug(c.name) === cleanSlug
    )
    if (foundDb) return foundDb.name
    const foundLocal = categories.value.find(
        (name) => name !== 'Tất cả' && toSlug(name) === cleanSlug
    )
    return foundLocal || 'Tất cả'
}

// Tự động đọc ?khoa=... khi mới vào trang, khi F5 hoặc khi dbCategories tải xong
watch(
    [() => route.query.khoa, dbCategories],
    ([khoaSlug]) => {
        activeCategory.value = getCategoryBySlug(khoaSlug)
    },
    { immediate: true }
)

// Chọn Khoa/Trường và cập nhật URL ?khoa=slug
function handleSelectCategory(categoryName) {
    const nextCategory = categoryName || 'Tất cả'
    activeCategory.value = nextCategory

    const nextQuery = { ...route.query }
    delete nextQuery.post
    delete nextQuery.comment
    const slug = getSlugForCategory(nextCategory)
    if (slug) nextQuery.khoa = slug
    else delete nextQuery.khoa

    router.replace({ query: nextQuery })
    if (!selectedPost.value) scrollToAnchorTop()
}

function handleClearAllFilters() {
    scrollToAnchorTop()
    savedScrollBeforeSearch = null
    search.value = ''
    activeNav.value = 'Bảng tin'
    isViewingPending.value = false
    handleSelectCategory('Tất cả')
}

// 1. Khi bấm xem bài viết: Cập nhật URL thành ?post=ID
function handleSelectPost(post) {
    selectedPost.value = post
    const query = { ...route.query, post: post.id }
    delete query.comment
    router.replace({ query })
}

// 2. Khi bấm quay lại: Xóa ?post=ID để URL trở về trang chủ
function handleBackToFeed() {
    selectedPost.value = null
    const nextQuery = { ...route.query }
    delete nextQuery.post
    delete nextQuery.comment
    router.replace({ query: nextQuery })
}

// 3. TỰ ĐỘNG MỞ BÀI VIẾT KHI TRÌNH DUYỆT CÓ ?post=ID (hoặc khi F5 tải lại trang)
watch([posts, () => route.query.post], async ([allPosts, postId], _previous, onCleanup) => {
    if (!postId) {
        selectedPost.value = null
        return
    }

    // Nếu bài viết đã có sẵn trong danh sách tải về
    const found = allPosts.find((p) => p.id === postId)
    if (found) {
        selectedPost.value = found
    } else if (props.apiAvailable) {
        let cancelled = false
        onCleanup(() => { cancelled = true })
        try {
            const post = await getPostById(postId, props.user?.id)
            if (!cancelled) selectedPost.value = post
        } catch (error) {
            if (cancelled) return
            // 👉 BÁO ĐÚNG CÂU TỪ SERVER: "Bài viết này đang chờ duyệt và chưa được công khai."
            triggerToast(error.message || 'Không thể truy cập bài viết này.')
            handleBackToFeed() // Đẩy người lạ quay về Bảng tin
        }
    }
}, { immediate: true })

// 👉 Trạng thái mở/đóng menu thả xuống của Profile
const isProfileMenuOpen = ref(false)


function toggleProfileMenu() {
    if (!props.user) {
        router.push('/login')
        return
    }
    isProfileMenuOpen.value = !isProfileMenuOpen.value
}

function handleSignOut() {
    isProfileMenuOpen.value = false
    emit('sign-out')
}

function handleOpenSettings() {
    isProfileMenuOpen.value = false
    router.push({ name: 'account-settings' })
}

function applyAccountUpdate(account) {
    if ((props.user?.id || props.user?._id) !== account.id) return
    const { dateOfBirth, gender, phoneNumber, address, ...sessionUser } = account
    localStorage.setItem('user', JSON.stringify(sessionUser))
    emit('update:user', sessionUser)
}

// 👉 XỬ LÝ XÓA BÀI VIẾT
async function handleDeletePost(post) {
    if (!props.user) {
        requireLogin('Đăng nhập để thực hiện thao tác.')
        return false
    }
    if (!confirm(`Bạn có chắc chắn muốn xóa bài viết "${post.title}" không?`)) return false

    try {
        await deletePost(post.id)
        posts.value = posts.value.filter((p) => p.id !== post.id)
        if (selectedPost.value && selectedPost.value.id === post.id) {
            handleBackToFeed()
        }
        triggerToast('Đã xóa bài viết thành công!')
        return true
    } catch (error) {
        triggerToast(error.message || 'Lỗi khi xóa bài viết')
        return false
    }
}

const postBeingEdited = ref(null)
const postHistoryTarget = ref(null)
const editorUserId = computed(() => String(props.user?.id || props.user?._id || ''))

function openPostEditor(post) {
    if (!props.user) return requireLogin('Vui lòng đăng nhập để sửa bài viết.')
    postBeingEdited.value = post
    modal.value = 'edit-post'
}

function applyUpdatedPost(updated) {
    posts.value = posts.value.map((post) => post.id === updated.id ? { ...post, ...updated } : post)
    if (selectedPost.value?.id === updated.id) selectedPost.value = { ...selectedPost.value, ...updated }
}

function closePostEditor() {
    postBeingEdited.value = null
    modal.value = ''
}

function handlePostEdited(post) {
    applyUpdatedPost(post)
    closePostEditor()
    triggerToast('Đã cập nhật bài viết.')
}

function openPostHistory(post) {
    postHistoryTarget.value = post
    modal.value = 'post-history'
}

function closePostHistory() {
    postHistoryTarget.value = null
    modal.value = ''
}

// 👉 XỬ LÝ BÁO CÁO BÀI VIẾT VI PHẠM
const reportTarget = ref(null)
const submittedReports = new Set()
const reportKey = (type, id) => `${props.user?.id || props.user?._id}:${type}:${id}`

const duplicateReportMessage = (type) => type === 'comment'
    ? 'Bạn đã báo cáo bình luận này rồi.'
    : 'Bạn đã báo cáo bài viết này rồi.'
let reportCheck

async function openReport(type, id) {
    if (!props.user) return requireLogin('Vui lòng đăng nhập để báo cáo.')
    if (!id) return triggerToast('Không tìm thấy nội dung cần báo cáo.')
    const key = reportKey(type, id)
    if (submittedReports.has(key)) return triggerToast(duplicateReportMessage(type))

    const check = { path: route.fullPath, modal: modal.value }
    reportCheck = check
    const isCurrent = () => reportCheck === check && route.fullPath === check.path
        && modal.value === check.modal && reportKey(type, id) === key

    if (props.apiAvailable && /^[a-f0-9]{24}$/i.test(id)) {
        try {
            const { reported } = await request(`/api/reports/status/${type}/${id}`)
            if (!isCurrent()) return
            if (reported) {
                submittedReports.add(key)
                return triggerToast(duplicateReportMessage(type))
            }
        } catch (error) {
            if (isCurrent()) triggerToast(error.message)
            return
        }
    }
    reportTarget.value = { type, id }
    modal.value = 'report'
}

function handleReportPost(post) {
    openReport('post', post.id || post._id)
}

function handleReportComment(comment) {
    openReport('comment', comment._id || comment.id)
}

function closeReport() {
    modal.value = ''
    reportTarget.value = null
}

function handleAlreadyReported() {
    const target = reportTarget.value
    if (!target) return
    submittedReports.add(reportKey(target.type, target.id))
    closeReport()
    triggerToast(duplicateReportMessage(target.type))
}

function handleReportSubmitted() {
    const target = reportTarget.value
    if (target) submittedReports.add(reportKey(target.type, target.id))
    closeReport()
    triggerToast('Đã gửi báo cáo đến ban quản trị!')
}

// 👉 Hàm lấy chữ cái viết tắt chuẩn tiếng Việt (Nguyen Hoang Vinh -> HV)
function getInitials(name = '') {
    if (!name) return 'SV'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase()
}

function isOwnPost(post) {
    const userId = props.user?.id ?? props.user?._id
    return Boolean(userId && String(post.authorId) === String(userId))
}

const navItems = computed(() => {
    const counts = { 'Bảng tin': 0, 'Hỏi đáp': 0, 'Thảo luận': 0, 'Tài liệu': 0, 'Đã lưu': 0, 'Bài đăng của tôi': 0 }
    const savedIds = new Set(saved.value)
    for (const post of posts.value) {
        if ((post.status ?? 'published') !== 'published') continue
        counts['Bảng tin']++
        if (isOwnPost(post)) counts['Bài đăng của tôi']++
        if (['Hỏi đáp', 'Thảo luận', 'Tài liệu'].includes(post.type)) counts[post.type]++
        if (post.isSaved || savedIds.has(post.id)) counts['Đã lưu']++
    }

    const items = [
        { label: 'Bảng tin', icon: 'grid' },
        { label: 'Hỏi đáp', icon: 'question' },       // 👉 Dành riêng cho câu hỏi học tập
        { label: 'Thảo luận', icon: 'message' },   // 👉 Trao đổi, chia sẻ, tìm nhóm
        { label: 'Tài liệu', icon: 'book' },       // 👉 Đề thi, slide, giáo trình
        { label: 'Đã lưu', icon: 'bookmark' },
        { label: 'Bài đăng của tôi', icon: 'edit' }
    ]
    // Nút Quản trị (chỉ hiện khi có quyền Admin/Moderator)
    if (props.canManageDashboard) items.push({ label: 'Quản trị', icon: 'spark' })
    return items.map((item) => ({ ...item, count: counts[item.label] ?? 0 }))
})

// 👉 Giữ nguyên "Cộng đồng học tập" không đổi
const pageTitle = computed(() => activeNav.value === 'Bảng tin' ? 'Cộng đồng học tập' : activeNav.value)

// Lấy object danh mục đang chọn từ dbCategories
const activeCategoryObj = computed(() => {
    if (!activeCategory.value || activeCategory.value === 'Tất cả') return null
    return dbCategories.value.find((c) => c.name === activeCategory.value) || null
})

// Chỉ đổi dòng ghi chú ngắn bên dưới theo mô tả của danh mục đang chọn
const pageSubtitle = computed(() => {
    if (activeCategory.value && activeCategory.value !== 'Tất cả') {
        return (
            activeCategoryObj.value?.description?.trim() ||
            `Trao đổi kiến thức và tài liệu thuộc ${activeCategory.value}.`
        )
    }
    return systemSettings.siteTagline
})

const filteredPosts = computed(() => {
    const keyword = toSlug(search.value)
    const list = posts.value.filter((post) => {
        // 👉 1. BỘ LỌC CHỜ DUYỆT:
        // Khi bật nút "Chờ duyệt": chỉ lấy bài status === 'pending'
        // Khi bình thường: chỉ lấy bài đã xuất bản (status !== 'pending')
        const matchesStatus = isViewingPending.value
            ? post.status === 'pending'
            : post.status !== 'pending';

        let matchesNav = true
        if (['Hỏi đáp', 'Thảo luận', 'Tài liệu'].includes(activeNav.value)) {
            matchesNav = post.type === activeNav.value
        } else if (activeNav.value === 'Đã lưu') {
            matchesNav = post.isSaved || saved.value.includes(post.id)
        } else if (activeNav.value === 'Bài đăng của tôi') {
            matchesNav = isOwnPost(post)
        }

        // 👉 3. KẾT HỢP VỚI CHỦ ĐỀ / DANH MỤC:
        const matchesCategory = activeCategory.value === 'Tất cả' || post.category === activeCategory.value;

        // 👉 4. KẾT HỢP VỚI TÌM KIẾM:
        if (!matchesStatus || !matchesNav || !matchesCategory) return false
        if (!keyword) return true
        if (post.isPinned && post.status === 'published' && 'da-ghim'.includes(keyword)) return true
        if ((post.isSaved || saved.value.includes(post.id)) && 'da-luu'.includes(keyword)) return true
        const postType = toSlug(post.type)
        if (['hoi-dap', 'thao-luan', 'tai-lieu'].includes(keyword)) return postType === keyword

        return [
            post.title, post.body, post.category, post.author, post.type,
            post.documentType, post.academicYear, post.file,
            ...(post.attachments || []).map((attachment) => attachment.file),
            ...(post.tags || []), ...(post.courseCodes || []), ...(post.courseNames || []),
            ...(post.courseLabels || []),
        ].some((value) => value && toSlug(value).includes(keyword))
    });

    const prioritizePinned = activeNav.value === 'Bảng tin' && activeCategory.value === 'Tất cả'
        && !isViewingPending.value
    return list.sort((a, b) => {
        if (prioritizePinned && Boolean(a.isPinned) !== Boolean(b.isPinned)) {
            return a.isPinned ? -1 : 1
        }
        if (sortBy.value === 'popular') return (b.likes || 0) - (a.likes || 0)
        if (sortBy.value === 'comments') return (b.comments || 0) - (a.comments || 0)

        const newestFirst = new Date(b.publishedAt || b.createdAt || 0) - new Date(a.publishedAt || a.createdAt || 0)
        return sortBy.value === 'oldest' ? -newestFirst : newestFirst
    })
});

function triggerToast(msg) {
    emit('toast', msg)
}

// Chỉ tải từ server khi vào trang hoặc khi đăng nhập/đổi user
watch([() => props.apiAvailable, () => props.user?.id], async ([ready, userId]) => {
    if (!ready) return
    try {
        fetchCategoriesData() // 👈 Gọi tải danh mục động từ MongoDB
        posts.value = await loadFeed({ userId })
    } catch (error) {
        triggerToast(error.message)
    }
}, { immediate: true })

// ==================== INTERACTIONS ====================
async function searchTrendingCourse(code) {
    if (route.name !== 'forum') {
        await router.push({ name: 'forum' })
        if (route.name !== 'forum') return
    }
    selectedPost.value = null
    activeNav.value = 'Bảng tin'
    isViewingPending.value = false
    search.value = code
    handleSelectCategory('Tất cả')
}

function setTopic(topic) {
    if (!categories.value.includes(topic)) return
    selectedPost.value = null
    activeNav.value = 'Bảng tin'
    const nextCat = activeCategory.value === topic ? 'Tất cả' : topic
    handleSelectCategory(nextCat)
}

const notifications = ref([])
const notificationsLoading = ref(false)
const notificationsError = ref(false)
const notificationsMarking = ref(false)
const hasUnreadNotifications = computed(() => notifications.value.some((item) => item.unread))
const notificationAccount = computed(() => props.user?.id || props.user?._id)
let notificationRequest

async function refreshNotifications({ background = false } = {}) {
    if (background && notificationsLoading.value) return
    notificationRequest?.abort()
    notificationsLoading.value = false
    if (!background) notificationsError.value = false
    if (!notificationAccount.value || !props.apiAvailable) return

    const controller = new AbortController()
    notificationRequest = controller
    if (!background) notificationsLoading.value = true
    try {
        const items = await request('/api/notifications', { signal: controller.signal })
        if (!controller.signal.aborted) {
            notifications.value = items
            notificationsError.value = false
        }
    } catch {
        if (!background && !controller.signal.aborted) notificationsError.value = true
    } finally {
        if (!controller.signal.aborted) notificationsLoading.value = false
    }
}

watch(notificationAccount, () => {
    notifications.value = []
    campusSharing.value = false
    campusMapVisited.value = showCampusMap.value
}, { flush: 'sync' })
watch([notificationAccount, () => props.apiAvailable, isNotificationsPage], () => refreshNotifications(), { immediate: true })
watch([notificationAccount, () => props.apiAvailable], ([account, available], _, onCleanup) => {
    if (!account || !available) return
    function checkNotifications() {
        if (document.visibilityState === 'visible' && !notificationsMarking.value) {
            refreshNotifications({ background: true })
        }
    }
    const timer = window.setInterval(checkNotifications, 30_000)
    document.addEventListener('visibilitychange', checkNotifications)
    onCleanup(() => {
        window.clearInterval(timer)
        document.removeEventListener('visibilitychange', checkNotifications)
    })
}, { immediate: true })
onBeforeUnmount(() => notificationRequest?.abort())

function backFromNotifications() {
    const previous = router.options.history.state.back
    if (typeof previous === 'string' && ['forum', 'document-library'].includes(router.resolve(previous).name)) {
        router.back()
        return
    }
    router.push({ name: 'forum' })
}

async function markNotificationRead(item) {
    if (!item.unread) return
    const account = notificationAccount.value
    try {
        await request('/api/notifications/read', {
            method: 'POST',
            body: JSON.stringify({ notificationId: item._id, type: item.type }),
        })
        if (account !== notificationAccount.value) return
        notificationRequest?.abort()
        notificationsLoading.value = false
        notifications.value = notifications.value.map((entry) => entry._id === item._id && entry.type === item.type
            ? { ...entry, unread: false }
            : entry)
    } catch (error) {
        if (account === notificationAccount.value) triggerToast(error.message)
    }
}

async function markNotificationsRead() {
    const account = notificationAccount.value
    notificationsMarking.value = true
    try {
        await request('/api/notifications/read', { method: 'POST' })
        if (account === notificationAccount.value) await refreshNotifications()
    } catch (error) {
        if (account === notificationAccount.value) triggerToast(error.message)
    } finally {
        notificationsMarking.value = false
    }
}

function navigateTo(item) {
    if (item === 'Bài đăng của tôi' && !props.user) return requireLogin('Đăng nhập để xem bài đăng của bạn.')
    selectedPost.value = null
    if (item === 'Quản trị') {
        router.push('/admin')
        return
    }
    if (isCenterPage.value) {
        activeNav.value = item
        router.push({ name: 'forum' })
        return
    }
    if (route.query.post) {
        const nextQuery = { ...route.query }
        delete nextQuery.post
        delete nextQuery.comment
        router.replace({ query: nextQuery })
    }
    activeNav.value = item
}

// 👉 ĐÃ SỬA: Bấm cần đăng nhập thì chuyển hướng thẳng sang trang /login mới
function requireLogin(message = 'Vui lòng đăng nhập để tiếp tục.') {
    if (message) triggerToast(message)
    router.push('/login')
}

async function toggleLike(post) {
    if (props.apiAvailable && post.apiType) {
        if (!props.user) return requireLogin('Đăng nhập để thích bài viết.')
        try {
            const result = await toggleInteraction(post.apiType, post.id, 'like')

            // 1. Cập nhật bài viết ngoài Bảng tin
            posts.value = posts.value.map((item) => item.id === post.id ? { ...item, isLiked: result.active, likes: result.count } : item)

            // 2. 👉 CẬP NHẬT NGAY TRONG TRANG CHI TIẾT ĐANG MỞ:
            if (selectedPost.value && selectedPost.value.id === post.id) {
                selectedPost.value = {
                    ...selectedPost.value,
                    isLiked: result.active,
                    likes: result.count
                }
            }
        } catch (error) { triggerToast(error.message) }
        return
    }
    liked.value = liked.value.includes(post.id) ? liked.value.filter((id) => id !== post.id) : [...liked.value, post.id]
}

async function toggleSave(post) {
    if (props.apiAvailable && post.apiType) {
        if (!props.user) return requireLogin('Đăng nhập để lưu bài viết.')
        try {
            const result = await toggleInteraction(post.apiType, post.id, 'save')

            // 1. Cập nhật ngoài Bảng tin
            posts.value = posts.value.map((item) => item.id === post.id ? { ...item, isSaved: result.active } : item)
            saved.value = result.active ? [...new Set([...saved.value, post.id])] : saved.value.filter((id) => id !== post.id)

            // 2. 👉 CẬP NHẬT NGAY TRONG TRANG CHI TIẾT:
            if (selectedPost.value && selectedPost.value.id === post.id) {
                selectedPost.value = {
                    ...selectedPost.value,
                    isSaved: result.active
                }
            }
            triggerToast(result.active ? 'Đã lưu vào bộ sưu tập' : 'Đã bỏ lưu bài viết')
            return true
        } catch (error) { triggerToast(error.message) }
        return
    }
    const wasSaved = saved.value.includes(post.id)
    saved.value = wasSaved ? saved.value.filter((id) => id !== post.id) : [...saved.value, post.id]
    triggerToast(wasSaved ? 'Đã bỏ lưu bài viết' : 'Đã lưu vào bộ sưu tập')
}

// 👉 Đồng bộ số lượng bình luận từ trang chi tiết ra bảng tin bên ngoài
function handleUpdateCommentCount({ postId, count }) {
    posts.value = posts.value.map((item) => item.id === postId ? { ...item, comments: count } : item)
}

const isCreatingPost = ref(false)

async function handleCreatePost(data) {
    if (isCreatingPost.value) return
    isCreatingPost.value = true
    try {
        await submitPost(data)
    } finally {
        isCreatingPost.value = false
    }
}

async function submitPost(data) {
    let status = data.type === 'Tài liệu' ? 'pending' : 'published'
    if (props.apiAvailable) {
        if (!props.user) return requireLogin('Đăng nhập để đăng bài lên cộng đồng.')
        try {
            if (data.type === 'Tài liệu') {
                if (!data.files?.length) return triggerToast('Vui lòng chọn tệp cần chia sẻ.')
                const saved = await uploadDocument({
                    files: data.files, title: data.title, description: data.body,
                    category: data.category, documentType: data.documentType,
                    academicYear: data.academicYear, courseCode: data.courseCode,
                    notifyEveryone: data.notifyEveryone,
                })
                status = saved.status
            } else if (data.images.length) {
                const formData = new FormData()
                formData.append('type', data.type)
                formData.append('title', data.title)
                formData.append('body', data.body || '')
                if (data.category !== null) formData.append('category', data.category)
                if (data.tags) formData.append('tags', data.tags)
                if (data.courseCode) formData.append('courseCode', data.courseCode)
                if (data.type === 'Hỏi đáp') formData.append('isAcademic', String(data.isAcademic))
                if (data.notifyEveryone) formData.append('notifyEveryone', 'true')
                for (const image of data.images) formData.append('images', image)
                status = (await savePost(formData)).post.status
            } else {
                const { images, ...post } = data
                status = (await savePost(post)).post.status
            }
        } catch (error) { return triggerToast(error.message) }
        try {
            posts.value = await loadFeed({ userId: props.user.id })
        } catch {
            modal.value = ''
            activeNav.value = 'Bảng tin'
            return triggerToast('Đã gửi thành công. Tải lại bảng tin để xem cập nhật.')
        }
    } else {
        const attachments = (data.files ?? []).map((file) => ({
            file: file.name,
            icon: file.type === 'application/pdf' ? '📘' : '📄',
            size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
            documentUrl: URL.createObjectURL(file),
        }))
        posts.value = [{
            id: Date.now(),
            author: props.user?.name || 'Bạn',
            authorId: props.user?.id ?? props.user?._id,
            initials: 'SV',
            color: 'purple',
            authorRole: props.user?.role,
            role: 'Sinh viên CTU',
            time: 'Vừa xong',
            likes: 0,
            comments: 0,
            ...data,
            status,
            tags: data.tags ? data.tags.split(',') : [],
            courseCodes: data.courseCode ? [data.courseCode] : [],
            courseNames: data.courseName ? [data.courseName] : [],
            courseLabels: data.courseCode ? [[data.courseCode, data.courseName].filter(Boolean).join(' · ')] : [],
            attachments,
            file: attachments[0]?.file ?? null,
            imageUrls: data.images.map((image) => URL.createObjectURL(image)),
            documentUrl: attachments[0]?.documentUrl ?? null,
        }, ...posts.value]
    }
    modal.value = ''
    activeNav.value = 'Bảng tin'
    const subject = data.type === 'Tài liệu' ? 'tài liệu' : 'bài viết'
    triggerToast(status === 'pending' ? `Đã gửi ${subject} và đang chờ duyệt.` : `Đã đăng ${subject}.`)
}

async function handleCommentSubmit({ body, images, finish }) {
    if (!commentPost.value) return finish(false)
    if (!props.user) {
        finish(false)
        return requireLogin('Đăng nhập để tham gia thảo luận.')
    }
    commentBusy.value = true
    try {
        const comment = await createComment(commentPost.value.id, body, null, false, images)
        comments.value.push(comment)
        finish(true)
        posts.value = posts.value.map((post) => post.id === commentPost.value.id ? { ...post, comments: post.comments + 1 } : post)
    } catch (error) { finish(false); triggerToast(error.message) } finally { commentBusy.value = false }
}

// ==========================================
// KÉO XUỐNG TRONG VÙNG ĐẦU BOX GIỮA ĐỂ LÀM MỚI
// ==========================================
const mainContentRef = ref(null)
const PTR_THRESHOLD = 62
const pullDistance = ref(0)
const isPulling = ref(false)
const isRefreshing = ref(false)
const isPtrFloating = ref(false)

let ptrStartX = 0
let ptrStartY = 0
let ptrTracking = false
let ptrMode = '' // 'mouse' | 'touch'
let suppressNextClick = false

async function runPullRefresh() {
    if (isRefreshing.value) return
    const refreshMap = showCampusMap.value
    isRefreshing.value = true
    pullDistance.value = 0

    try {
        const minWait = new Promise((r) => setTimeout(r, 450))
        if (refreshMap) {
            const [refreshed] = await Promise.all([campusMapPage.value?.refreshMap(), minWait])
            if (refreshed && showCampusMap.value) triggerToast('Đã làm mới bản đồ.')
            return
        }
        if (props.apiAvailable) {
            const [, freshPosts] = await Promise.all([
                fetchCategoriesData(),
                loadFeed({ userId: props.user?.id }),
                minWait,
            ])
            posts.value = freshPosts
        } else {
            await minWait
        }
        triggerToast('Đã cập nhật bảng tin mới nhất!')
    } catch (error) {
        triggerToast(error.message || (refreshMap ? 'Không thể làm mới bản đồ.' : 'Không thể làm mới bảng tin.'))
    } finally {
        isRefreshing.value = false
        isPtrFloating.value = false
    }
}

function canStartPull(target, mode, clientY) {
    if (isAccountSettings.value || selectedPost.value || isRefreshing.value) return false
    if (mode === 'touch' && !showCampusMap.value && window.scrollY > 2) return false

    const mainEl = mainContentRef.value
    if (!mainEl || !mainEl.contains(target)) return false

    if (showCampusMap.value) return Boolean(campusMapPage.value && target.closest?.('.campus-header'))

    // Chỉ cho phép kéo trong khoảng từ "Cộng đồng học tập" đến hết dải tag danh mục
    const stripBarEl = mainEl.querySelector('.sticky-filter-bar')
    if (stripBarEl && clientY > stripBarEl.getBoundingClientRect().bottom + 10) {
        return false
    }

    if (target?.closest?.('.hero-carousel-wrapper, .category-strip, button, a, input, textarea, select, .dropdown-menu, .sort-menu')) {
        return false
    }
    return true
}

function updatePtrFloatingMode() {
    const heading = showCampusMap.value ? mainContentRef.value?.querySelector('.campus-header') : welcomeRowRef.value
    isPtrFloating.value = (heading?.getBoundingClientRect().top ?? 100) < 60
}

function onCenterTouchStart(e) {
    if (e.touches?.length !== 1 || !canStartPull(e.target, 'touch', e.touches[0].clientY)) return
    ptrTracking = true
    ptrMode = 'touch'
    ptrStartX = e.touches[0].clientX
    ptrStartY = e.touches[0].clientY
    isPulling.value = false
    pullDistance.value = 0
    updatePtrFloatingMode()
}

function onCenterMouseDown(e) {
    if (e.button !== 0 || !canStartPull(e.target, 'mouse', e.clientY)) return
    ptrTracking = true
    ptrMode = 'mouse'
    ptrStartX = e.clientX
    ptrStartY = e.clientY
    isPulling.value = false
    pullDistance.value = 0
    updatePtrFloatingMode()
    window.addEventListener('mousemove', onPtrMouseMove)
    window.addEventListener('mouseup', onPtrEnd)
}

function handlePtrMove(clientX, clientY, nativeEvent) {
    if (!ptrTracking) return
    const dx = clientX - ptrStartX
    const dy = clientY - ptrStartY

    if (showCampusMap.value && ptrMode === 'touch' && dy > Math.abs(dx) && nativeEvent?.cancelable) {
        nativeEvent.preventDefault()
    }

    if (!isPulling.value) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
            stopPtrTracking()
            return
        }
        // Đã bỏ điều kiện window.scrollY <= 2 ở đây!
        if (dy > 14 && dy > Math.abs(dx) * 1.4) {
            isPulling.value = true
            suppressNextClick = true
            window.getSelection()?.removeAllRanges()
        } else {
            return
        }
    }

    if (dy <= 0) {
        pullDistance.value = 0
        return
    }

    if (nativeEvent?.cancelable) nativeEvent.preventDefault()
    pullDistance.value = Math.min(105, Math.round(dy * 0.45))
}

function onCenterTouchMove(e) {
    if (!ptrTracking || ptrMode !== 'touch' || !e.touches?.length) return
    handlePtrMove(e.touches[0].clientX, e.touches[0].clientY, e)
}

function onPtrMouseMove(e) {
    if (!ptrTracking || ptrMode !== 'mouse') return
    handlePtrMove(e.clientX, e.clientY, e)
}

function stopPtrTracking() {
    ptrTracking = false
    ptrMode = ''
    isPulling.value = false
    window.removeEventListener('mousemove', onPtrMouseMove)
    window.removeEventListener('mouseup', onPtrEnd)
}

function onPtrEnd() {
    if (!ptrTracking) return
    const shouldRefresh = isPulling.value && pullDistance.value >= PTR_THRESHOLD
    stopPtrTracking()

    if (shouldRefresh) {
        runPullRefresh()
    } else {
        pullDistance.value = 0
        isPtrFloating.value = false
    }

    if (suppressNextClick) {
        setTimeout(() => { suppressNextClick = false }, 80)
    }
}

function onCenterClickCapture(e) {
    if (suppressNextClick) {
        e.stopPropagation()
        e.preventDefault()
        suppressNextClick = false
    }
}

const showBackToTop = ref(false)
const rightbarRef = ref(null)
const backToTopLeft = ref(null)
const backToTopButton = ref(null)
let columnsObserver

function updateBackToTopPosition() {
    const main = mainContentRef.value
    const rightbar = rightbarRef.value
    const content = (main?.querySelector('.notification-page, .post-card, .feed-list') ?? main)?.getBoundingClientRect()
    const widget = rightbar?.querySelector('.side-widget')?.getBoundingClientRect()
    const buttonWidth = backToTopButton.value?.$el?.getBoundingClientRect().width
    if (!content?.width || !widget?.width || !buttonWidth || widget.left <= content.right) {
        backToTopLeft.value = null
        return
    }

    const clearance = 4
    const gap = widget.left - content.right
    backToTopLeft.value = gap >= buttonWidth + clearance * 2
        ? (content.right + widget.left) / 2
        : content.right - buttonWidth / 2 - 12
}

function updateBackToTop() {
    showBackToTop.value = window.scrollY > 350
}

watch([backToTopButton, () => route.name, selectedPost], updateBackToTopPosition, { flush: 'post' })

function backToTop() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' })
}

onMounted(() => {
    updateBackToTop()
    updateBackToTopPosition()
    window.addEventListener('scroll', updateBackToTop, { passive: true })
    window.addEventListener('resize', updateBackToTopPosition)
    if (typeof ResizeObserver !== 'undefined') {
        columnsObserver = new ResizeObserver(updateBackToTopPosition)
        if (mainContentRef.value) columnsObserver.observe(mainContentRef.value)
        if (rightbarRef.value) columnsObserver.observe(rightbarRef.value)
    }
})

onBeforeUnmount(() => {
    window.removeEventListener('scroll', updateBackToTop)
    window.removeEventListener('resize', updateBackToTopPosition)
    columnsObserver?.disconnect()
    stopPtrTracking()
})
</script>

<template>
    <div class="app-shell">
        <header class="topbar">
            <a class="brand" href="/" @click.prevent="navigateTo('Bảng tin')">
                <span class="brand-mark"><span></span><span></span><span></span><span></span></span>
                <span class="brand-copy" :title="siteName">
                    <span class="site-brand-name">{{ siteName }}</span>
                    <small>CTU COMMUNITY</small>
                </span>
            </a>
            <div class="global-search-shell">
                <div class="global-search">
                    <Icon name="search" :size="19" />
                    <input v-model="search" placeholder="Tìm bài viết, tài liệu, chủ đề..."
                        aria-label="Tìm bài viết, tài liệu, chủ đề" />
                    <button v-if="search" type="button" class="search-clear-btn" title="Xóa nội dung tìm kiếm"
                        @click="search = ''">
                        <Icon name="close" :size="13" />
                    </button>
                    <button class="voice-search-button" type="button" title="Tìm bằng giọng nói tiếng Việt"
                        @click="isVoiceOpen = true">
                        <Icon name="mic" :size="17" />
                    </button>
                </div>
            </div>
            <div class="top-actions">
                <nav class="top-shortcuts" aria-label="Truy cập nhanh">
                    <button type="button" class="icon-button" aria-label="Trang chủ" title="Trang chủ"
                        @click="navigateTo('Bảng tin')">
                        <Icon name="home" />
                    </button>
                    <button type="button" class="icon-button" aria-label="Học cùng AI" title="Học cùng AI"
                        aria-haspopup="dialog" @click="openAi()">
                        <Icon name="spark" />
                    </button>
                    <RouterLink class="icon-button" :to="{ name: 'document-library' }" aria-label="Kho lưu trữ tài liệu"
                        title="Kho lưu trữ tài liệu">
                        <Icon name="book" />
                    </RouterLink>
                    <RouterLink class="icon-button" :to="{ name: 'campus-map' }" aria-label="Bản đồ Khu II"
                        title="Bản đồ Khu II">
                        <Icon name="map" />
                    </RouterLink>
                    <RouterLink class="icon-button notification-button" :to="{ name: 'notifications' }"
                        title="Thông báo"
                        :aria-label="hasUnreadNotifications ? 'Thông báo, có mục chưa đọc' : 'Thông báo'">
                        <Icon name="bell" /><i v-if="hasUnreadNotifications" aria-hidden="true" />
                    </RouterLink>
                    <RouterLink class="icon-button" :to="{ name: 'account-settings' }" aria-label="Cài đặt tài khoản"
                        title="Cài đặt tài khoản">
                        <Icon name="settings" />
                    </RouterLink>
                </nav>
                <span class="top-divider" aria-hidden="true"></span>
                <!-- 👉 NÚT VÀO TRANG QUẢN TRỊ: Tự động hiện khi tài khoản có quyền Admin/Moderator -->
                <button v-if="canManageDashboard" class="admin-entry-button" aria-label="Vào trang quản trị"
                    @click="router.push('/admin')">
                    <Icon name="shield" :size="15" /> Vào trang quản trị
                </button>

                <!-- 👉 KHỐI PROFILE VỚI MENU SỔ XUỐNG -->
                <div class="profile-dropdown-wrapper">
                    <button class="profile-button" @click="toggleProfileMenu">
                        <span class="avatar avatar-purple">{{ getInitials(user?.name) }}</span>
                        <span class="profile-name">
                            {{ user?.name || 'Đăng nhập' }}
                            <small>
                                {{ accountSubtitle }}
                            </small>
                        </span>
                        <Icon name="chevron" :size="15" :class="{ 'icon-rotated': isProfileMenuOpen }" />
                    </button>

                    <!-- MENU THẢ XUỐNG KHI ĐÃ ĐĂNG NHẬP -->
                    <div v-if="user && isProfileMenuOpen" class="dropdown-menu">
                        <div class="dropdown-user-info">
                            <span class="user-display-name">{{ user.name }}</span>
                            <span class="user-display-email">{{ user.email }}</span>
                            <span v-if="user.username" class="user-badge">@{{ user.username }}</span>
                        </div>

                        <div class="dropdown-divider"></div>

                        <button class="dropdown-item" @click="handleOpenSettings">
                            <Icon name="settings" :size="16" />
                            <span>Cài đặt tài khoản</span>
                        </button>

                        <button v-if="canManageDashboard" class="dropdown-item"
                            @click="router.push('/admin'); isProfileMenuOpen = false">
                            <Icon name="shield" :size="16" />
                            <span>Khu vực Quản trị</span>
                        </button>

                        <div class="dropdown-divider"></div>

                        <button class="dropdown-item item-danger" @click="handleSignOut">
                            <Icon name="close" :size="16" />
                            <span>Đăng xuất</span>
                        </button>
                    </div>

                    <!-- Lớp nền trong suốt để bấm ra ngoài là tự động đóng menu -->
                    <div v-if="isProfileMenuOpen" class="dropdown-backdrop" @click="isProfileMenuOpen = false"></div>
                </div>
            </div>
        </header>

        <button v-if="campusSharing && !showCampusMap" type="button" class="campus-sharing-stop"
            aria-label="Tắt chia sẻ vị trí" @click="campusMapPage?.stopLocationSharing()">
            <Icon name="locate" :size="16" />
            <span>Định vị đang bật</span>
            <strong>Tắt</strong>
        </button>

        <div class="layout">
            <aside class="sidebar">
                <div class="side-label">KHÔNG GIAN HỌC TẬP</div>
                <nav class="main-nav">
                    <button v-for="item in navItems" :key="item.label" class="nav-item"
                        :class="{ selected: activeNav === item.label }"
                        :aria-current="!isCenterPage && activeNav === item.label ? 'page' : undefined"
                        @click="navigateTo(item.label)">
                        <Icon :name="item.icon" /><span>{{ item.label }}</span>
                        <b v-if="item.count">{{ item.count }}</b>
                    </button>
                </nav>

                <div class="side-label topic-label">
                    CHỦ ĐỀ YÊU THÍCH
                    <button type="button" aria-label="Chọn chủ đề yêu thích" title="Chọn chủ đề yêu thích"
                        @click="openFavoriteTopics">
                        <Icon name="plus" :size="15" />
                    </button>
                </div>

                <div class="topic-list">
                    <button v-for="(topic, index) in favoriteTopics" :key="topic._id" type="button" class="topic-item"
                        :class="{ 'topic-active': activeCategory === topic.name }" @click="setTopic(topic.name)">
                        <span class="topic-symbol" :class="topicColors[index % topicColors.length]"
                            aria-hidden="true">#</span>
                        {{ topic.name }}
                    </button>
                </div>

                <button type="button" class="study-card" aria-haspopup="dialog" @click="openAi()">
                    <span class="study-sun" aria-hidden="true">✦</span>
                    <strong>Học cùng AI</strong>
                    <span class="study-card-description">Biến tài liệu thành kiến thức dễ nhớ.</span>
                    <span class="study-card-action">
                        Thử ngay
                        <Icon name="arrow" :size="14" />
                    </span>
                </button>

                <div class="sidebar-bottom">
                    <div class="side-footer">
                        <span>© 2026 StudyHub CTU</span>
                        <span>Được tạo bởi sinh viên, cho sinh viên 💚</span>
                    </div>
                </div>
            </aside>

            <!-- CỘT GIỮA: Banner nằm NGOÀI và PHÍA TRÊN box màu -->
            <div class="center-column" :class="{ 'is-ptr-pulling': isPulling }" @mousedown="onCenterMouseDown"
                @touchstart.passive="onCenterTouchStart" @touchmove="onCenterTouchMove" @touchend="onPtrEnd"
                @touchcancel="onPtrEnd" @click.capture="onCenterClickCapture">

                <HeroBanner v-if="!selectedPost && !isCenterPage" :user="user" @open-ai="openAi()"
                    @open-docs="router.push({ name: 'document-library' })" @open-community="openCommunity"
                    @update:user="applyAccountUpdate" @toast="triggerToast" />

                <!-- Vòng tròn Pull-to-Refresh không chữ, nằm giữa Banner và "Cộng đồng học tập" -->
                <div class="ptr-indicator" :class="{
                    'is-ready': pullDistance >= PTR_THRESHOLD,
                    'is-refreshing': isRefreshing,
                    'is-dragging': isPulling,
                    'is-floating': isPtrFloating
                }" :style="isPtrFloating ? {
                    opacity: isRefreshing || pullDistance > 8 ? 1 : 0
                } : {
                    height: `${isRefreshing ? 56 : pullDistance}px`,
                    marginBottom: isRefreshing || pullDistance > 8 ? '12px' : '0px',
                    opacity: isRefreshing || pullDistance > 8 ? 1 : 0
                }">
                    <div class="ptr-circle"
                        :style="!isRefreshing ? { transform: `scale(${Math.min(1, 0.65 + pullDistance / 110)})` } : {}">
                        <Icon name="refresh" :size="22" class="ptr-svg" :class="{ spinning: isRefreshing }"
                            :style="!isRefreshing ? { transform: `rotate(${Math.min(pullDistance * 4, 360)}deg)` } : {}" />
                    </div>
                </div>

                <main ref="mainContentRef" class="main-content" :style="activeThemeStyle"
                    :class="{ 'has-faculty-banner': !selectedPost && !isCenterPage && Boolean(activeCategoryBanner) }">
                    <Transition name="faculty-fade">
                        <div v-if="!selectedPost && !isCenterPage && activeCategoryBanner" :key="activeCategoryBanner"
                            class="faculty-hero-backdrop" aria-hidden="true">
                            <div class="faculty-bg-image"
                                :style="{ backgroundImage: `url('${activeCategoryBanner}')` }"></div>
                            <div class="faculty-bg-overlay" :style="{
                                background: `linear-gradient(180deg, ${activeCategoryColor}3D 0%, ${activeCategoryColor}22 58%, transparent 100%)`
                            }"></div>
                        </div>
                    </Transition>

                    <CampusMapPage v-if="campusMapVisited" v-show="showCampusMap" ref="campusMapPage"
                        :key="`campus-map:${notificationAccount || 'guest'}`" :active="showCampusMap"
                        :user-id="notificationAccount" :available="apiAvailable"
                        @sharing-change="campusSharing = $event" @login="requireLogin()" @toast="triggerToast" />

                    <PostDetailPage v-if="selectedPost" :key="selectedPost.id" :search-query="search"
                        :post="selectedPost"
                        :target-comment-id="route.query.post === selectedPost.id && typeof route.query.comment === 'string' ? route.query.comment : undefined"
                        :user="user" :api-available="apiAvailable"
                        :back-label="isAccountSettings ? 'Quay lại cài đặt' : isNotificationsPage ? 'Quay lại thông báo' : isDocumentLibrary ? 'Quay lại kho tài liệu' : 'Quay lại bảng tin'"
                        :liked="liked" :saved="saved" @back="handleBackToFeed" @like="toggleLike" @save="toggleSave"
                        @delete-post="handleDeletePost" @report-post="handleReportPost"
                        @report-comment="handleReportComment" @edit-post="openPostEditor"
                        @post-history="openPostHistory" @update-comments="handleUpdateCommentCount"
                        @require-login="requireLogin" @toast="triggerToast" />

                    <AccountSettingsPage v-else-if="isAccountSettings"
                        :key="`account-settings:${notificationAccount || 'guest'}`" :user="user"
                        :available="apiAvailable" :delete-post="handleDeletePost" :unsave-post="toggleSave"
                        :categories="categories" @update:user="applyAccountUpdate" @open-post="handleSelectPost"
                        @favorite-topics="openFavoriteTopics" @posts-updated="applyUpdatedPost" @toast="triggerToast"
                        @login="requireLogin()" />

                    <NotificationsPage v-else-if="isNotificationsPage" :signed-in="Boolean(notificationAccount)"
                        :available="apiAvailable" :items="notifications" :loading="notificationsLoading"
                        :failed="notificationsError" :marking="notificationsMarking" @retry="refreshNotifications"
                        @mark-read="markNotificationsRead" @open-notification="markNotificationRead"
                        @login="requireLogin()" @back="backFromNotifications" />

                    <DocumentLibrary v-else-if="isDocumentLibrary" :api-available="apiAvailable"
                        v-model:search="librarySearch" :category="activeCategory" @select-post="handleSelectPost"
                        @toast="triggerToast" />

                    <template v-else-if="!isCampusMap">
                        <div ref="welcomeRowRef" class="welcome-row">
                            <div class="welcome-copy">
                                <h1 class="welcome-title" :title="pageTitle">
                                    <span class="welcome-title-text">{{ pageTitle }}</span>
                                    <span class="wave">✳</span>
                                </h1>
                                <p class="welcome-subtitle" :title="pageSubtitle">
                                    {{ pageSubtitle }}
                                </p>
                            </div>

                            <!-- CỤM NÚT GÓC PHẢI -->
                            <div class="welcome-actions">
                                <!-- 👉 NÚT CHỜ DUYỆT THIẾT KẾ SANG TRỌNG & TỐI GIẢN -->
                                <button v-if="pendingPostsCount > 0" type="button" class="pending-filter-btn"
                                    :class="{ 'active': isViewingPending }" title="Bấm để lọc bài viết đang chờ duyệt"
                                    @click="isViewingPending = !isViewingPending">
                                    <Icon name="history" :size="15" class="pending-icon-svg" />
                                    <span>Chờ duyệt</span>
                                    <span class="pending-badge">{{ pendingPostsCount }}</span>
                                </button>

                                <button type="button" class="primary-button" @click="modal = 'post'">
                                    <Icon name="plus" /> Đăng bài
                                </button>
                            </div>
                        </div>

                        <Feed :user="user" :search-query="search" :categories="categories"
                            :active-category="activeCategory" :posts="filteredPosts" :api-available="apiAvailable"
                            :liked="liked" :saved="saved" :sort-by="sortBy" :is-pending-view="isViewingPending"
                            @select-post="handleSelectPost" @create-post="modal = 'post'" @open-ai="openAi()"
                            @set-category="handleSelectCategory" @sort="handleSortChange" @like="toggleLike"
                            @save="toggleSave" @delete-post="handleDeletePost" @report-post="handleReportPost"
                            @edit-post="openPostEditor" @post-history="openPostHistory"
                            @clear-filters="handleClearAllFilters"
                            @load-more="triggerToast('Bạn đang xem tất cả bài viết mới nhất')" @toast="triggerToast" />
                    </template>
                </main>
            </div>

            <aside ref="rightbarRef" class="rightbar">
                <CommunityStats :api-available="apiAvailable" :signed-in="!!user" />

                <TrendingCourses :api-available="apiAvailable" @select="searchTrendingCourse" />

                

                <div class="right-footer">
                    <a href="#about" @click.prevent="triggerToast('StudyHub — không gian học tập của sinh viên CTU')">Về
                        StudyHub</a>
                    <span>·</span>
                    <a href="#help" @click.prevent="triggerToast('Trung tâm trợ giúp đang được cập nhật')">Trợ giúp</a>
                    <span>·</span>
                    <a href="#privacy" @click.prevent="triggerToast('Quyền riêng tư của bạn luôn được tôn trọng')">Quyền
                        riêng
                        tư</a>
                    <p class="support-email">Email hỗ trợ:
                        <a :href="`mailto:${systemSettings.contactEmail}`">{{ systemSettings.contactEmail }}</a>
                    </p>
                    <small>Made for CTU students, with ♡</small>
                </div>
            </aside>
        </div>

        <BackNavButton v-if="showBackToTop && !modal && !isVoiceOpen" ref="backToTopButton" class="feed-back-to-top"
            :class="{ 'is-aligned': backToTopLeft !== null }"
            :style="backToTopLeft === null ? undefined : { left: backToTopLeft + 'px' }" direction="up"
            label="Về đầu trang" @click="backToTop" />

        <!-- Modal Tìm kiếm giọng nói -->
        <VoiceSearchModal v-if="isVoiceOpen" @close="isVoiceOpen = false"
            @search="search = $event; handleSelectCategory('Tất cả'); activeNav = 'Bảng tin'; triggerToast(`Đang tìm kiếm: &quot;${$event}&quot;`)" />

        <!-- 3 Modal Người dùng (ĐÃ XÓA AuthModal KHỎI ĐÂY) -->
        <PostModal v-if="modal === 'post'" :default-faculty="user?.userType === 'student' ? user.faculty : ''"
            :can-announce="apiAvailable && user?.role === 'admin'" :categories="categories"
            :api-available="apiAvailable" :is-submitting="isCreatingPost" @close="modal = ''"
            @submit="handleCreatePost" />

        <PostEditModal v-else-if="modal === 'edit-post' && postBeingEdited" :key="postBeingEdited.id"
            :post="postBeingEdited" :user-id="editorUserId" :categories="categories" @close="closePostEditor"
            @saved="handlePostEdited" />

        <PostEditHistoryModal v-else-if="modal === 'post-history' && postHistoryTarget" :key="postHistoryTarget.id"
            :post="postHistoryTarget" @close="closePostHistory" />

        <ReportModal v-else-if="modal === 'report' && reportTarget" :target="reportTarget" @close="closeReport"
            @submitted="handleReportSubmitted" @already-reported="handleAlreadyReported" />

        <CommentsModal v-else-if="modal === 'comments'" :post="commentPost" :comments="comments" :user="user"
            :busy="commentBusy" @close="modal = ''" @submit="handleCommentSubmit" />

        <AiModal v-else-if="modal === 'ai'" :user="user" :api-available="apiAvailable" @close="modal = ''"
            @require-login="requireLogin" @toast="triggerToast" />

        <BaseModal v-else-if="modal === 'favorite-topics'" title="Chủ đề yêu thích"
            :intro="`Chọn tối đa ${MAX_FAVORITE_TOPICS} chủ đề (${favoriteTopicDraft.length}/${MAX_FAVORITE_TOPICS}).`"
            icon="bookmark" @close="modal = ''">
            <p v-if="favoriteTopicLoading">Đang tải chủ đề yêu thích…</p>
            <p v-else-if="!favoriteTopicLoaded" role="alert">{{ favoriteTopicError || 'Chưa tải được chủ đề yêu thích.'
                }}</p>
            <p v-else-if="!dbCategories.length">Chưa có chủ đề để chọn.</p>
            <div v-else class="favorite-topic-picker">
                <label v-for="category in dbCategories" :key="category._id" class="favorite-topic-option">
                    <input v-model="favoriteTopicDraft" type="checkbox" :value="category._id"
                        :disabled="favoriteTopicSaving || (favoriteTopicDraft.length >= MAX_FAVORITE_TOPICS && !favoriteTopicDraft.includes(category._id))" />
                    <span>{{ category.name }}</span>
                </label>
            </div>
            <p v-if="favoriteTopicLoaded && favoriteTopicError" role="alert">{{ favoriteTopicError }}</p>
            <template #footer>
                <button v-if="!favoriteTopicLoaded && !favoriteTopicLoading" type="button" class="primary-button"
                    @click="openFavoriteTopics">Thử lại</button>
                <button v-else type="button" class="primary-button"
                    :disabled="favoriteTopicLoading || favoriteTopicSaving || !favoriteTopicLoaded || !dbCategories.length"
                    @click="saveFavoriteTopics">
                    {{ favoriteTopicSaving ? 'Đang lưu…' : 'Lưu lựa chọn' }}
                </button>
            </template>
        </BaseModal>
    </div>
</template>

<style scoped>
.support-email {
    width: 100%;
    margin: 0;
    overflow-wrap: anywhere;
}

.support-email a {
    color: var(--side-accent);
}

.support-email a:is(:hover, :focus-visible) {
    text-decoration: underline;
}

.campus-sharing-stop {
    position: fixed;
    z-index: 21;
    inset-inline-start: 16px;
    bottom: max(16px, env(safe-area-inset-bottom));
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 8px 12px;
    border: 1px solid #b7dbc7;
    border-radius: 999px;
    background: #f0f9f3;
    color: #22573e;
    box-shadow: 0 2px 10px #152a1e22;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
}

.campus-sharing-stop:hover {
    background: #e3f3e9;
}

.campus-sharing-stop:focus-visible {
    outline: 2px solid #28764f;
    outline-offset: 2px;
}

.campus-sharing-stop strong {
    border-inline-start: 1px solid #b7dbc7;
    padding-inline-start: 9px;
}

.brand-mark {
    flex-shrink: 0;
}

.brand-copy {
    min-width: 0;
}

.site-brand-name {
    display: block;
    max-width: clamp(84px, 14vw, 160px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.featured-cover {
    display: block;
    outline: 1px dashed transparent;
    outline-offset: -1px;
}

.featured-cover:is(:hover, :focus-visible) {
    outline-color: var(--side-accent);
}

.featured-library-link {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 9px;
    color: var(--side-accent);
    font-size: var(--side-detail-size);
    font-weight: 600;
    text-decoration: none;
}

.featured-library-link:hover {
    text-decoration: underline;
}

.feed-back-to-top {
    position: fixed;
    right: max(16px, env(safe-area-inset-right));
    bottom: max(20px, calc(env(safe-area-inset-bottom) + 12px));
    z-index: 25;
}

.feed-back-to-top.is-aligned {
    top: 80%;
    right: auto;
    bottom: auto;
    transform: translate(-50%, -50%);
}

.search-clear-btn {
    background: transparent !important;
    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    width: 26px;
    height: 26px;
    border-radius: 50% !important;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #94a3b8;
    cursor: pointer;
    padding: 0;
    margin-right: 4px;
    transition: all 0.2s ease;
}

.search-clear-btn:hover {
    background: #e2e8f0 !important;
    color: #1e293b;
}

/* Khung bao bọc dropdown */
.profile-dropdown-wrapper {
    position: relative;
    display: inline-block;
}

/* Xoay mũi tên khi mở menu */
.icon-rotated {
    transform: rotate(180deg);
    transition: transform 0.2s ease;
}

/* Khung menu thả xuống */
.dropdown-menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    width: 240px;
    background: #ffffff;
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 10px 30px -5px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.04);
    padding: 0.5rem;
    z-index: 100;
    animation: dropdownFadeIn 0.15s ease-out;
}

@keyframes dropdownFadeIn {
    from {
        opacity: 0;
        transform: translateY(-6px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

/* Phần thông tin user ở đầu menu */
.dropdown-user-info {
    padding: 0.6rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
}

.user-display-name {
    font-weight: 700;
    font-size: 0.92rem;
    color: #0f172a;
}

.user-display-email {
    font-size: 0.78rem;
    color: #64748b;
    word-break: break-all;
}

.user-badge {
    align-self: flex-start;
    margin-top: 0.25rem;
    color: #059669;
    font-weight: 600;
    font-size: 0.72rem;
    text-align: start;
    overflow-wrap: anywhere;
}

.dropdown-divider {
    height: 1px;
    background: #f1f5f9;
    margin: 0.4rem 0;
}

/* Từng dòng nút trong menu */
.dropdown-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.6rem 0.75rem;
    background: transparent;
    border: none;
    border-radius: 8px;
    color: #334155;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
    text-align: left;
}

.dropdown-item:hover {
    background: #f8fafc;
    color: #0f172a;
}

/* Dòng đăng xuất màu đỏ cảnh báo */
.dropdown-item.item-danger {
    color: #ef4444;
}

.dropdown-item.item-danger:hover {
    background: #fef2f2;
    color: #dc2626;
}

/* Lớp nền trong suốt click-away */
.dropdown-backdrop {
    position: fixed;
    inset: 0;
    z-index: 99;
}

.sidebar {
    padding-top: 0.25rem !important;
}

.sidebar>.study-card {
    flex-shrink: 0;
}

.favorite-topic-picker {
    display: grid;
    gap: 4px;
    max-height: min(42vh, 300px);
    overflow-y: auto;
}

.favorite-topic-option {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    color: #334155;
    font-size: 14px;
    cursor: pointer;
}

.favorite-topic-option:hover {
    background: #f0fdf4;
}

.favorite-topic-option:has(input:disabled) {
    opacity: .5;
    cursor: default;
}

.favorite-topic-option input {
    accent-color: #059669;
}

.side-label:first-child {
    margin-top: 0 !important;
}

/* 👉 CỤM NÚT GÓC PHẢI */
.welcome-actions {
    display: flex;
    align-items: center;
    gap: 10px;
}

/* ĐỒNG BỘ NÚT TẠO BÀI VIẾT BẰNG CỠ CHỮ & CHIỀU CAO VỚI NÚT CHỜ DUYỆT */
.welcome-actions .primary-button {
    height: 40px !important;
    /* Chiều cao 40px bằng nút Chờ duyệt */
    padding: 0 16px !important;
    font-size: 13.5px !important;
    /* Nâng cỡ chữ từ 10px lên 13.5px to rõ */
    font-weight: 600 !important;
    border-radius: 10px !important;
    /* Bo góc 10px đồng bộ */
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05) !important;
}

/* Đảm bảo icon dấu cộng to và cân đối */
.welcome-actions .primary-button svg {
    width: 15px !important;
    height: 15px !important;
}

/* 👉 NÚT CHỜ DUYỆT (TRẠNG THÁI BÌNH THƯỜNG: NỀN TRẮNG TINH TẾ) */
.pending-filter-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 40px;
    padding: 0 14px;
    background: #ffffff;
    border: 1.5px solid #f09d74;
    border-radius: 10px;
    color: #f09d74;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.pending-filter-btn:hover {
    background: #fbf9e5;
    color: #f09d74;
    transform: translateY(-1px);
}

.pending-icon-svg {
    color: #f09d74;
    /* Icon đồng hồ màu cam đất nhẹ */
}

.pending-badge {
    background: #f09d74;
    color: #ffffff;
    font-size: 11px;
    padding: 2px 5px;
    border-radius: 10px;
    line-height: 1;
}

/* ======================================================== */
/* 👉 KHI ĐƯỢC BẤM CHỌN (ACTIVE: CHUYỂN TÔNG XANH MINT DỊU MẮT) */
/* ======================================================== */
.pending-filter-btn.active {
    background: #ecfdf5 !important;
    /* Nền xanh ngọc bạc hà rất mát */
    border-color: #10b981 !important;
    /* Viền xanh lá thương hiệu StudyHub */
    color: #10b981 !important;
    /* Chữ xanh lục đậm sang trọng */
    box-shadow: 0 4px 8px rgba(16, 185, 129, 0.15) !important;
}

.pending-filter-btn.active .pending-icon-svg {
    color: #10b981 !important;
    /* Icon đổi sang màu xanh */
}

.pending-filter-btn.active .pending-badge {
    background: #10b981 !important;
    /* Badge đổi sang màu xanh lá tươi */
    color: #ffffff !important;
    /* Số màu trắng nổi bật */
}

.layout {
    align-items: flex-start !important;
    padding-top: 0.75rem !important;
}

/* 1. ĐẨY KHỐI GIỮA LÊN NGANG VỚI "KHÔNG GIAN HỌC TẬP" */
.main-content {
    padding-top: 0 !important;
    margin-top: 0 !important;
}

/* Triệt tiêu khoảng hở phía trên của chữ "Cộng đồng học tập" */
.welcome-row h1 {
    margin-top: 0 !important;
    padding-top: 0 !important;
    line-height: 1.15 !important;
}

/* 2. ĐẨY CỘT WIDGET BÊN PHẢI LÊN NGANG HÀNG */
.rightbar {
    padding-top: 0 !important;
    margin-top: 0 !important;
}

.mini-stats,
.rightbar .side-widget:first-child {
    margin-top: 0 !important;
}

/* HIỆU ỨNG CHUYỂN MÀU NỀN MƯỢT MÀ KHI ĐỔI CHỦ ĐỀ */
.main-content {
    padding: 16px 20px 24px 20px !important;
    border-radius: 10px !important;
    border: 1px solid transparent;
    transition: background-color 0.4s ease, border-color 0.4s ease !important;
}

/* ======================================================== */
/* 👉 THIẾT KẾ 3 CỘT CUỘN ĐỘC LẬP CHUẨN FACEBOOK / TWITTER   */
/* ======================================================== */

/* 1. KHỐI BÊN TRÁI (SIDEBAR): CỐ ĐỊNH & CUỘN RIÊNG BIỆT */
.sidebar {
    position: sticky !important;
    top: 76px !important;
    /* Dính ngay dưới thanh Topbar */
    height: calc(100vh - 76px) !important;
    /* Chiều cao vừa khít màn hình */
    overflow-y: auto !important;
    /* Bật cuộn riêng độc lập */
    padding-top: 12px !important;
    padding-bottom: 30px !important;
    /* Đệm đáy để cuộn hết nội dung footer */
    padding-right: 8px !important;
    scrollbar-width: thin;
    /* Firefox */
    scrollbar-color: transparent transparent;
    transition: scrollbar-color 0.2s ease;
}

/* 2. KHỐI BÊN PHẢI (RIGHTBAR): CỐ ĐỊNH & CUỘN RIÊNG BIỆT */
.rightbar {
    position: sticky !important;
    top: 76px !important;
    /* Dính ngay dưới thanh Topbar */
    height: calc(100vh - 76px) !important;
    /* Chiều cao vừa khít màn hình */
    overflow-y: auto !important;
    /* Bật cuộn riêng độc lập */
    padding-top: 12px !important;
    padding-bottom: 30px !important;
    /* Đệm đáy để xem hết tài liệu nổi bật */
    padding-right: 6px !important;
    scrollbar-width: thin;
    scrollbar-color: transparent transparent;
    transition: scrollbar-color 0.2s ease;
}

/* 3. KHỐI GIỮA (MAIN CONTENT): BÀI VIẾT CUỘN TỰ NHIÊN */
.main-content {
    min-width: 0 !important;
    padding-top: 12px !important;
    padding-bottom: 60px !important;
}

.main-content:has(:deep(.feed-list)) {
    padding-bottom: 16px !important;
}

.main-content:has(:deep(.post-detail-container)) {
    padding-block: 12px !important;
}

/* ======================================================== */
/* 🎨 THANH CUỘN MỎNG TINH TẾ (CHỈ HIỆN KHI RÊ CHUỘT VÀO)  */
/* ======================================================== */
.sidebar::-webkit-scrollbar,
.rightbar::-webkit-scrollbar {
    width: 5px !important;
    /* Thanh cuộn siêu mỏng 5px */
}

.sidebar::-webkit-scrollbar-track,
.rightbar::-webkit-scrollbar-track {
    background: transparent !important;
}

.sidebar::-webkit-scrollbar-thumb,
.rightbar::-webkit-scrollbar-thumb {
    background: transparent !important;
    /* Bình thường ẩn đi cho thẩm mỹ */
    border-radius: 10px !important;
    transition: background 0.2s ease !important;
}

/* Rê chuột vào cột trái hoặc cột phải thì thanh cuộn mới hiện lên */
.sidebar:hover::-webkit-scrollbar-thumb,
.rightbar:hover::-webkit-scrollbar-thumb {
    background: #cbd5e1 !important;
    /* Hiện màu xám bạc nhẹ */
}

.sidebar:hover::-webkit-scrollbar-thumb:hover,
.rightbar:hover::-webkit-scrollbar-thumb:hover {
    background: #10b981 !important;
    /* Rê vào con lăn đổi màu xanh StudyHub */
}

/* Khi rê chuột vào cột thì Firefox cũng hiện thanh cuộn */
.sidebar:hover,
.rightbar:hover {
    scrollbar-color: #cbd5e1 transparent !important;
}

/* Khối tiêu đề đầu trang tự co giãn và cắt "..." khi quá dài */
.welcome-copy {
    flex: 1;
    min-width: 0;
}

.welcome-actions {
    flex-shrink: 0;
}

.welcome-title {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    margin: 0 0 5px 0 !important;
}

.welcome-title-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
}

.welcome-title .wave {
    flex-shrink: 0;
    margin-left: 0;
}

.welcome-subtitle {
    margin: 0 0 10px 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.main-content {
    position: relative;
}

.faculty-hero-backdrop {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 185px;
    /* Vừa khít từ mép trên xuống tới ngang chữ "Khám phá cộng đồng" */
    border-radius: 10px 10px 0 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;
    /* Mờ dần từ trên xuống dưới tới 0% */
    -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 32%, transparent 100%);
    mask-image: linear-gradient(to bottom, #000 0%, #000 32%, transparent 100%);
}

.faculty-bg-image {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center;
    opacity: 0.3;
    transition: background-image 0.35s ease, opacity 0.35s ease;
}

.faculty-bg-overlay {
    position: absolute;
    inset: 0;
}

.main-content.has-faculty-banner .welcome-subtitle {
    color: #475569;
    font-weight: 500;
}

.faculty-fade-enter-active,
.faculty-fade-leave-active {
    transition: opacity 0.28s ease;
}

.faculty-fade-enter-from,
.faculty-fade-leave-to {
    opacity: 0;
}

/* Đảm bảo chữ và nút nằm nổi rõ trên lớp ảnh nền */
.welcome-row,
:deep(.hero-carousel-wrapper) {
    position: relative;
    z-index: 1;
}

/* Riêng .feed-heading (chứa menu sắp xếp) phải cao hơn .sticky-filter-bar (z-index: 15) */
:deep(.feed-heading) {
    position: relative;
    z-index: 18;
}

.center-column {
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.faculty-hero-backdrop {
    height: 165px;
    /* Bây giờ banner đã ra ngoài nên 165px khớp chuẩn từ đỉnh box xuống tới "Khám phá cộng đồng" */
}

.center-column.is-ptr-pulling {
    user-select: none;
    cursor: grabbing;
}

.ptr-indicator {
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: height 0.24s cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 0.24s ease, opacity 0.2s ease;
}

.ptr-indicator.is-dragging {
    transition: none;
}

.ptr-circle {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: #ffffff;
    border: 1.5px solid #e2e8f0;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
    color: #475569;
    display: grid;
    place-items: center;
    transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.15s ease;
}

.ptr-indicator.is-ready .ptr-circle,
.ptr-indicator.is-refreshing .ptr-circle {
    border-color: #10b981;
    background: #ecfdf5;
    color: #059669;
}

.ptr-svg {
    display: block;
}

.ptr-svg.spinning {
    animation: ptrSpin 0.65s linear infinite;
}

@keyframes ptrSpin {
    to {
        transform: rotate(360deg);
    }
}

.ptr-indicator.is-floating {
    position: sticky;
    top: 88px;
    z-index: 16;
    height: 0 !important;
    margin-bottom: 0 !important;
    overflow: visible;
    pointer-events: none;
}

.ptr-indicator.is-floating .ptr-circle {
    transform: translateY(10px);
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.14);
}
</style>
