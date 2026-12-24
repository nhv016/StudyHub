<script setup>
import { reactive, ref, computed, onMounted, onUnmounted, watch } from 'vue'
import PostImageViewer from '../user/posts/PostImageViewer.vue'
import SearchHighlight from '../../components/SearchHighlight.vue'
import AdminDateFilter from './AdminDateFilter.vue'
import AdminColumnFilter from './AdminColumnFilter.vue'
import AdminPagination from './AdminPagination.vue'
import AdminPostMetrics from './AdminPostMetrics.vue'
import AdminPostPreviewModal from './AdminPostPreviewModal.vue'
import { focusAdminRow } from './focusAdminRow.js'
import Icon from '../../components/Icon.vue'
import { mapPost } from '../../utils/formatters.js'
import { searchCourses } from '../../api/index.js'
import {
    getAdminPosts,
    updateAdminPost,
    deleteAdminPost,
} from '../../api/admin.js'

const props = defineProps({
    type: { type: String, default: 'all' },
    focusId: { type: String, default: '' },
})

const emit = defineEmits(['toast', 'table-edge-change'])

const posts = ref([])
const filterOptions = ref({ categories: [], academicYears: [], tags: [] })
const selectedTag = ref('')
const selectedCourseCode = ref('')
const courseCatalog = ref(null)
const loading = ref(false)
const updatingId = ref(null)
const error = ref('')
let pendingFocusId = props.focusId
const previewPost = ref(null)
const previewStatusError = ref('')
const imageViewerUrls = ref([])
const activeImage = ref(null)

function openImageViewer(urls, index) {
    imageViewerUrls.value = urls
    activeImage.value = index
}

// Bộ lọc & Phân trang
const search = ref('')
const searchFieldOptions = [
    { key: 'author', label: 'Tác giả' },
    { key: 'title', label: 'Tiêu đề' },
    { key: 'content', label: 'Nội dung' },
]
const defaultSearchFields = searchFieldOptions.map(({ key }) => key)
const searchFields = ref([...defaultSearchFields])
const sortOrder = ref('')
const sortOptions = [['newest', 'Mới nhất'], ['oldest', 'Cũ nhất']]
const dateFrom = ref('')
const dateTo = ref('')
const categoryFilter = ref('all')
const typeFilter = computed(() => props.type)
const statusFilter = ref('all')
const pinnedOnly = ref(false)
const pageStart = ref(null)
const topScrollbar = ref(null)
const postsCard = ref(null)
const tableViewport = ref(null)
const postsTable = ref(null)
const tableWidth = ref(0)
const hasHorizontalOverflow = ref(false)
const extendTableRight = ref(false)
let tableResizeObserver
const mirroredScrollPositions = new WeakMap()

function updateHorizontalOverflow() {
    const viewport = tableViewport.value
    if (!viewport) return
    const shell = pageStart.value
    const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(shell)
    const availableWidth = shell.clientWidth - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd)
    extendTableRight.value = availableWidth < tableMinimumWidth.value + 2
    tableWidth.value = viewport.scrollWidth
    hasHorizontalOverflow.value = tableWidth.value - viewport.clientWidth > 1
    if (postsCard.value) emit('table-edge-change', postsCard.value.getBoundingClientRect().right)
}

function syncHorizontalScroll(source, target) {
    if (!target) return
    const position = source.scrollLeft
    const mirroredPosition = mirroredScrollPositions.get(source)
    mirroredScrollPositions.delete(source)
    if (position === mirroredPosition || Math.abs(target.scrollLeft - position) < 1) return

    target.scrollLeft = position
    mirroredScrollPositions.set(target, target.scrollLeft)
}

function changePage(nextPage) {
    if (nextPage === pagination.value.page) return
    pendingFocusId = ''
    loadPosts(nextPage)
    pageStart.value?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' })
}
const pagination = ref({ page: 1, limit: 15, total: 0, totalPages: 0 })
const isAllPostsTab = computed(() => typeFilter.value === 'all')
const showCourses = computed(() => ['Hỏi đáp', 'Tài liệu'].includes(typeFilter.value))
const showTags = computed(() => typeFilter.value === 'Thảo luận')
const showDocumentDetails = computed(() => typeFilter.value === 'Tài liệu')
const showImages = computed(() => ['Hỏi đáp', 'Thảo luận'].includes(typeFilter.value))
const emptyColumnFilters = () => ({
    postType: '', course: '', tag: '', documentType: '',
    academicYear: '', imagePresence: '', filePresence: '', engagement: '',
})
const columnFilters = reactive(emptyColumnFilters())
const categoryOptions = computed(() => [...filterOptions.value.categories]
    .sort((a, b) => a.localeCompare(b, 'vi')).map((name) => [name, name]))
const academicDateParts = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric', month: 'numeric', timeZone: 'Asia/Ho_Chi_Minh',
}).formatToParts(new Date())
const academicYearNow = Number(academicDateParts.find(({ type }) => type === 'year').value)
const academicMonthNow = Number(academicDateParts.find(({ type }) => type === 'month').value)
const currentAcademicYear = academicYearNow - (academicMonthNow < 9 ? 1 : 0)
const academicYearOptions = Array.from({ length: currentAcademicYear - 1999 }, (_, index) => {
    const year = currentAcademicYear - index
    const label = `${year}–${year + 1}`
    return [label, label]
})
const tagSuggestions = computed(() => [...(filterOptions.value.tags ?? [])]
    .sort((a, b) => a.localeCompare(b, 'vi')).map((tag) => [tag, `#${tag}`]))
const courseSuggestions = computed(() => {
    const courses = new Map((courseCatalog.value ?? []).map((course) => [course.code, course.name]))
    for (const post of posts.value) {
        for (const course of post.courses ?? []) {
            if (course?.code && !courses.has(course.code)) courses.set(course.code, course.name)
        }
    }
    return [...courses].map(([code, name]) => [code, name ? `${code} · ${name}` : code])
})

watch(showCourses, async (visible) => {
    if (!visible || courseCatalog.value !== null) return
    courseCatalog.value = []
    try {
        courseCatalog.value = await searchCourses()
    } catch {
        courseCatalog.value = null
    }
}, { immediate: true })

const typeOptions = ['Hỏi đáp', 'Thảo luận', 'Tài liệu'].map((type) => [type, type])
const documentTypeOptions = [
    'Bài giảng & slide', 'Ghi chú & tóm tắt', 'Bài tập & thực hành',
    'Đề thi & ôn tập', 'Báo cáo & đồ án', 'Tài liệu tham khảo',
].map((type) => [type, type])
const postStatusOptions = [
    ['published', 'Đã duyệt'], ['pending', 'Chờ duyệt'], ['hidden', 'Đã ẩn'],
]
const rejectedStatus = ['rejected', 'Từ chối']
const statusOptions = [...postStatusOptions, rejectedStatus, ['reported', 'Có báo cáo']]
const rejectedPostStatusOptions = [...postStatusOptions, rejectedStatus]
const presenceOptions = [['yes', 'Có'], ['no', 'Không có']]
const engagementPresets = {
    likesAbove: { label: 'Trên 100 tim', engagementMinimum: 100 },
    likesRange: { label: 'Từ 100 đến 200 tim', engagementMinimum: 100, engagementMaximum: 200 },
    commentsAbove: { label: 'Trên 50 bình luận', engagementMinimum: 50 },
}
const engagementOptions = [
    ['most', 'Nhiều tương tác nhất'],
    ['mostComments', 'Nhiều bình luận nhất'],
    ['mostLikes', 'Nhiều tim nhất'],
    ['no', 'Không có tương tác'],
    ...Object.entries(engagementPresets).map(([key, preset]) => [key, preset.label]),
]
const resetFilters = () => {
    search.value = ''
    searchFields.value = [...defaultSearchFields]
    sortOrder.value = ''
    dateFrom.value = ''
    dateTo.value = ''
    categoryFilter.value = 'all'
    statusFilter.value = 'all'
    pinnedOnly.value = false
    Object.assign(columnFilters, emptyColumnFilters())
    selectedTag.value = ''
    selectedCourseCode.value = ''
}
function filterByMetric(status) {
    resetFilters()
    statusFilter.value = status
}

const metricTotalLabel = computed(() => ({
    'Hỏi đáp': 'Tổng câu hỏi',
    'Thảo luận': 'Tổng thảo luận',
    'Tài liệu': 'Tổng tài liệu',
})[typeFilter.value] || 'Tổng bài viết')

const tableColumnWidths = computed(() => [
    46, 218, 210,
    ...(isAllPostsTab.value ? [120] : []),
    146,
    ...(showCourses.value ? [166] : []),
    ...(showTags.value ? [128] : []),
    ...(showDocumentDetails.value ? [146, 112] : []),
    ...(showImages.value || showDocumentDetails.value ? [100] : []),
    146, 146, 260,
])
const tableMinimumWidth = computed(() => tableColumnWidths.value.reduce((total, width) => total + width, 0))
watch(tableMinimumWidth, updateHorizontalOverflow, { flush: 'post' })
const tableColumnCount = computed(() => tableColumnWidths.value.length)
const tableRows = computed(() => posts.value.map((post) => {
    const description = [post.body, post.description, post.content].find((value) => value?.trim())?.trim()
    if (isAllPostsTab.value) return { post, description }

    const mapped = mapPost(post)
    const images = new Set(mapped.imageUrls)
    const files = new Set((post.attachments ?? []).map((file) => file.url).filter(Boolean))
    if (mapped.documentUrl) {
        const attachments = mapped.isImage ? images : files
        attachments.add(mapped.documentUrl)
    }

    return {
        post,
        description,
        courses: mapped.courseLabels,
        tags: mapped.tags,
        imageCount: images.size,
        imageUrls: [...images],
        fileCount: files.size,
    }
}))

// 1. Quản lý chọn hàng loạt (Bulk Selection)
const selectedPostIds = ref([])
const isAllSelected = computed(() => {
    return posts.value.length > 0 && selectedPostIds.value.length === posts.value.length
})

function toggleSelectAll() {
    if (isAllSelected.value) {
        selectedPostIds.value = []
    } else {
        selectedPostIds.value = posts.value.map(p => p._id)
    }
}

// Tính toán thống kê KPI
const stats = ref({
    total: 0,
    pending: 0,
    published: 0,
    hidden: 0, // 👉 Thêm dòng này
    reported: 0,
})

let postsRequest = 0
watch(typeFilter, () => {
    Object.assign(columnFilters, emptyColumnFilters())
    selectedTag.value = ''
    selectedCourseCode.value = ''
    postsRequest += 1
    posts.value = []
    selectedPostIds.value = []
    loading.value = true
})

async function loadPosts(page = pagination.value.page) {
    const request = ++postsRequest
    const focus = pendingFocusId
    loading.value = true
    error.value = ''
    selectedPostIds.value = [] // Reset chọn khi chuyển trang/lọc
    try {
        const { engagementMinimum, engagementMaximum } = engagementPresets[columnFilters.engagement] ?? {}
        const result = await getAdminPosts({
            ...columnFilters,
            tagExact: selectedTag.value && selectedTag.value === columnFilters.tag ? 'true' : undefined,
            courseExact: selectedCourseCode.value && selectedCourseCode.value === columnFilters.course ? 'true' : undefined,
            engagementMinimum,
            engagementMaximum,
            page,
            focus,
            search: search.value,
            searchFields: searchFields.value.join(','),
            sortOrder: sortOrder.value,
            dateFrom: dateFrom.value,
            dateTo: dateTo.value,
            category: categoryFilter.value,
            type: typeFilter.value,
            status: statusFilter.value,
            pinned: pinnedOnly.value ? 'true' : undefined,
        })
        if (request !== postsRequest) return
        posts.value = result.posts || []
        if (result.filterOptions) filterOptions.value = result.filterOptions
        pagination.value = result.pagination || pagination.value
        pendingFocusId = ''
        if (!focus && page > pagination.value.totalPages && page > 1) {
            return await loadPosts(Math.max(1, pagination.value.totalPages))
        }

        // 👉 THÊM DÒNG NÀY:
        if (result.stats) {
            stats.value = result.stats
        }
        if (focus) {
            const target = posts.value.find((post) => post._id === focus)
            if (target) {
                selectedPostIds.value = [target._id]
                await focusAdminRow(`admin-post-${target._id}`)
            } else {
                error.value = 'Không tìm thấy bài viết được báo cáo. Bài viết có thể đã bị xóa.'
            }
        }
    } catch (err) {
        if (request === postsRequest) error.value = err.message || 'Không thể tải danh sách bài viết'
    } finally {
        if (request === postsRequest) loading.value = false
    }
}

function openPostPreview(post) {
    previewStatusError.value = ''
    previewPost.value = post
}

async function changeStatus(post, newStatus, reason = '') {
    if (updatingId.value === post._id) return
    updatingId.value = post._id
    previewStatusError.value = ''
    try {
        // Gửi cả lý do lên backend
        const res = await updateAdminPost(post._id, {
            status: newStatus,
            moderationReason: reason || undefined
        })

        // 👉 Cập nhật lại post trong modal với dữ liệu đầy đủ từ backend trả về
        if (res.post) {
            Object.assign(post, res.post)
            if (previewPost.value?._id === post._id) {
                previewPost.value = { ...res.post }
            }
        } else {
            post.status = newStatus
        }

        await loadPosts() // Tải lại danh sách & làm mới số liệu KPI
    } catch (err) {
        const message = err.message || 'Không thể cập nhật trạng thái bài viết.'
        if (previewPost.value?._id === post._id && newStatus === 'hidden' && reason) {
            previewStatusError.value = message
        } else {
            emit('toast', message)
        }
    } finally {
        if (updatingId.value === post._id) updatingId.value = null
    }
}

// Hàm chọn / bỏ chọn khi nhấn vào bất kỳ đâu trên dòng
function toggleRowSelection(postId, event) {
    // Nếu người dùng click vào nút, checkbox, select hoặc link tiêu đề thì không can thiệp
    if (event.target.closest('input, button, select, a')) {
        return
    }

    const index = selectedPostIds.value.indexOf(postId)
    if (index > -1) {
        selectedPostIds.value.splice(index, 1) // Bỏ chọn nếu đã có
    } else {
        selectedPostIds.value.push(postId) // Chọn nếu chưa có
    }
}

async function togglePin(post) {
    const nextPinState = !post.isPinned
    updatingId.value = post._id
    try {
        await updateAdminPost(post._id, { isPinned: nextPinState })
        post.isPinned = nextPinState
        if (pinnedOnly.value) await loadPosts()
    } catch (err) {
        alert(err.message || 'Không thể ghim bài viết')
    } finally {
        updatingId.value = null
    }
}

async function removePost(post) {
    if (!window.confirm(`Bạn có chắc muốn xóa bài viết "${post.title}"?`)) return
    try {
        await deleteAdminPost(post._id)
        if (previewPost.value?._id === post._id) previewPost.value = null
        emit('toast', 'Đã xóa bài viết thành công!')
        await loadPosts()
    } catch (err) {
        emit('toast', err.message || 'Không thể xóa bài viết')
    }
}

// 2. Thao tác hàng loạt (Bulk Actions)
async function bulkUpdateStatus(newStatus) {
    const actionText = newStatus === 'published' ? 'duyệt' : 'ẩn'
    if (!window.confirm(`Bạn có chắc muốn ${actionText} ${selectedPostIds.value.length} bài viết đã chọn?`)) return

    loading.value = true
    try {
        await Promise.all(selectedPostIds.value.map(id => updateAdminPost(id, { status: newStatus })))
        await loadPosts()
    } catch (err) {
        alert('Có lỗi xảy ra trong quá trình cập nhật hàng loạt: ' + err.message)
    } finally {
        loading.value = false
    }
}

async function bulkDelete() {
    const ids = [...selectedPostIds.value]
    if (!ids.length || !window.confirm(`CẢNH BÁO: Bạn có chắc muốn xóa vĩnh viễn ${ids.length} bài viết đã chọn?`)) return

    loading.value = true
    const results = await Promise.allSettled(ids.map((id) => deleteAdminPost(id)))
    const deleted = results.filter(({ status }) => status === 'fulfilled').length
    const failed = ids.length - deleted
    if (failed) {
        emit('toast', deleted ? `Đã xóa ${deleted} bài viết. Không xóa được ${failed} bài.` : 'Không thể xóa các bài viết đã chọn.')
    } else {
        emit('toast', `Đã xóa ${deleted} bài viết thành công!`)
    }
    await loadPosts()
}

// 3. Xuất file Excel / CSV báo cáo
// 3. Xuất file Excel / CSV có hộp thoại xác nhận bộ lọc & số dòng
function exportToCSV() {
    if (!posts.value.length) return

    // 1. Tổng hợp các điều kiện lọc và tìm kiếm đang áp dụng
    const activeFilters = []

    if (search.value.trim()) {
        activeFilters.push(`- Từ khóa tìm kiếm: "${search.value.trim()}"`)
    }
    if (categoryFilter.value && categoryFilter.value !== 'all') {
        activeFilters.push(`- Chuyên mục môn học: ${categoryFilter.value}`)
    }
    if (typeFilter.value && typeFilter.value !== 'all') {
        activeFilters.push(`- Thể loại bài: ${typeFilter.value}`)
    }
    if (statusFilter.value && statusFilter.value !== 'all') {
        const statusMap = {
            published: 'Đã duyệt (Published)',
            pending: 'Chờ duyệt (Pending)',
            hidden: 'Đã ẩn',
            reported: 'Bị báo cáo (Reported)'
        }
        activeFilters.push(`- Trạng thái kiểm duyệt: ${statusMap[statusFilter.value] || statusFilter.value}`)
    }

    const extraFilters = Object.values(columnFilters).filter((value) => value.trim()).length
    if (extraFilters) activeFilters.push(`- Bộ lọc theo cột: ${extraFilters}`)

    const filterSummary = activeFilters.length > 0
        ? `\nBộ lọc đang áp dụng:\n${activeFilters.join('\n')}`
        : '\nBộ lọc: Đang xuất tất cả (Không có bộ lọc nào)';

    // 2. Nội dung hộp thoại hỏi người dùng
    const confirmMessage =
        `XÁC NHẬN XUẤT BÁO CÁO EXCEL\n` +
        `----------------------------------------\n` +
        `• Số lượng xuất: ${posts.value.length} dòng bài viết\n` +
        `${filterSummary}\n` +
        `----------------------------------------\n` +
        `Bạn có muốn tiếp tục xuất file không?`

    // Nếu người dùng bấm "Hủy" (Cancel) thì dừng lại
    if (!window.confirm(confirmMessage)) return

    // 3. Tiến hành tạo và tải file CSV (Hỗ trợ chuẩn tiếng Việt UTF-8 BOM cho Excel)
    const headers = ['Mã bài viết', 'Tiêu đề', 'Tác giả', 'Chuyên mục', 'Loại bài', 'Lượt thích', 'Bình luận', 'Báo cáo', 'Trạng thái', 'Ngày tạo']

    const rows = posts.value.map(p => {
        const statusText = statusOptions.find(([status]) => status === p.status)?.[1] ?? p.status
        return [
            `"${p._id}"`,
            `"${(p.title || '').replace(/"/g, '""')}"`,
            `"${(p.author?.name || 'Ẩn danh').replace(/"/g, '""')}"`,
            `"${p.category || 'Chưa phân loại'}"`,
            `"${p.type || 'Thảo luận'}"`,
            p.likeCount ?? p.likedBy?.length ?? 0,
            p.commentCount || 0,
            p.reportsCount || p.reportCount || 0,
            `"${statusText}"`,
            `"${formatDate(p.createdAt)}"`
        ]
    })

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `Danh_Sach_Bai_Viet_CTU_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
}

function formatDate(dateStr) {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
}

watch([search, searchFields, sortOrder, dateFrom, dateTo, categoryFilter, typeFilter, statusFilter, pinnedOnly, columnFilters], (_val, _old, onCleanup) => {
    pendingFocusId = ''
    postsRequest += 1
    loading.value = true
    const timer = window.setTimeout(() => loadPosts(1), 250)
    onCleanup(() => window.clearTimeout(timer))
})

onMounted(() => {
    loadPosts()
    tableResizeObserver = new ResizeObserver(updateHorizontalOverflow)
    tableResizeObserver.observe(pageStart.value)
    tableResizeObserver.observe(postsCard.value)
    tableResizeObserver.observe(tableViewport.value)
    tableResizeObserver.observe(postsTable.value)
})

onUnmounted(() => {
    postsRequest += 1
    tableResizeObserver?.disconnect()
})
</script>

<template>
    <section ref="pageStart" class="admin-shell" :style="{ '--base-table-width': `${tableMinimumWidth}px` }">
        <!-- 1. Header & Nút xuất báo cáo -->
        <div class="admin-header-row posts-content-width" :class="{ 'posts-content-extended': extendTableRight }">
            <div>
                <h1 class="admin-page-heading">Quản lý bài viết & Kiểm duyệt</h1>
                <p class="admin-page-subheading">Hệ thống duyệt bài học thuật, quản lý bài đăng và phản hồi vi phạm.</p>
            </div>
            <div class="header-action-btns">
                <!-- Tìm nút Xuất Excel và sửa lại như sau: -->
                <button class="btn-secondary" :disabled="!posts.length || loading"
                    :title="!posts.length ? 'Không có dữ liệu bài viết để xuất' : 'Tải file CSV mở trên Excel'"
                    @click="exportToCSV">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>Xuất Excel</span>
                </button>
                <button class="btn-refresh" :disabled="loading" @click="loadPosts()">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        :class="{ 'spin-icon': loading }">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                        <path d="M3 3v5h5" />
                        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                        <path d="M16 21h5v-5" />
                    </svg>
                    <span>Làm mới</span>
                </button>
            </div>
        </div>

        <!-- 2. Thẻ KPI Metrics -->
        <AdminPostMetrics class="posts-content-width" :class="{ 'posts-content-extended': extendTableRight }"
            :stats="stats" :active-filter="statusFilter" :total-label="metricTotalLabel" @filter="filterByMetric" />

        <div v-if="error" class="admin-alert-error" role="alert">{{ error }}</div>

        <!-- 3. Bảng dữ liệu và Bộ lọc -->
        <div ref="postsCard" class="posts-card posts-content-width"
            :class="{ 'posts-content-extended': extendTableRight }">
            <div class="top-pagination-bar">
                <AdminPagination :pagination="pagination" :visible-count="tableRows.length" :disabled="loading"
                    @change="changePage" />
            </div>

            <div class="filter-bar">
                <div class="search-box">
                    <div class="search-entry">
                        <Icon name="search" :size="16" class="search-icon" />
                        <input v-model="search" type="search" placeholder="Tìm bài viết…" aria-label="Tìm bài viết" />
                    </div>
                    <div class="search-fields" role="group" aria-label="Trường tìm kiếm">
                        <label v-for="field in searchFieldOptions" :key="field.key" class="search-field">
                            <input v-model="searchFields" type="checkbox" :value="field.key"
                                :disabled="searchFields.length === 1 && searchFields.includes(field.key)" />
                            <span>{{ field.label }}</span>
                        </label>
                    </div>
                </div>

                <div class="filter-actions">
                    <AdminDateFilter v-model="dateFrom" label="Từ ngày" :max="dateTo" />
                    <AdminDateFilter v-model="dateTo" label="Đến ngày" :min="dateFrom" />
                    <button type="button" class="pinned-filter" :aria-pressed="pinnedOnly"
                        @click="pinnedOnly = !pinnedOnly">
                        <Icon name="pin" :size="15" />
                        Đã ghim
                    </button>
                    <button type="button" class="btn-reset" @click="resetFilters">Đặt lại</button>
                </div>
            </div>

            <div v-show="hasHorizontalOverflow" ref="topScrollbar" class="table-scrollbar-top" tabindex="0"
                role="region" aria-label="Cuộn ngang bảng bài viết"
                @scroll.passive="syncHorizontalScroll($event.currentTarget, tableViewport)">
                <div :style="{ width: `${tableWidth}px` }"></div>
            </div>
            <div ref="tableViewport" class="table-container"
                :class="{ 'table-container-fitted': !hasHorizontalOverflow || !posts.length }" tabindex="0"
                role="region" aria-label="Bảng bài viết"
                @scroll.passive="posts.length && syncHorizontalScroll($event.currentTarget, topScrollbar)">
                <table ref="postsTable" class="posts-table">
                    <colgroup>
                        <col v-for="(width, index) in tableColumnWidths" :key="index" :style="{ width: `${width}px` }">
                    </colgroup>
                    <thead>
                        <tr>
                            <!-- Checkbox chọn tất cả -->
                            <th scope="col" class="col-check">
                                <input type="checkbox" aria-label="Chọn tất cả bài viết" :checked="isAllSelected"
                                    @change="toggleSelectAll" />
                            </th>
                            <th scope="col" class="col-main">
                                <div class="col-header-flex post-sort-heading">
                                    <AdminColumnFilter v-model="sortOrder"
                                        :label="typeFilter === 'Hỏi đáp' ? 'Câu hỏi' : 'Bài viết'"
                                        :options="sortOptions" />
                                    <span class="posts-count-pill">{{ pagination.total }}</span>
                                </div>
                            </th>
                            <th scope="col">Mô tả / Nội dung</th>
                            <th v-if="isAllPostsTab" scope="col">
                                <AdminColumnFilter v-model="columnFilters.postType" label="Loại"
                                    :options="typeOptions" />
                            </th>
                            <th scope="col">
                                <AdminColumnFilter v-model="categoryFilter" label="Danh mục"
                                    :options="categoryOptions" />
                            </th>
                            <th v-if="showCourses" scope="col">
                                <AdminColumnFilter :model-value="columnFilters.course" label="Học phần"
                                    :suggestions="courseSuggestions"
                                    @update:model-value="columnFilters.course = $event; selectedCourseCode = ''"
                                    @suggestion-selected="selectedCourseCode = $event" />
                            </th>
                            <th v-if="showTags" scope="col">
                                <AdminColumnFilter :model-value="columnFilters.tag" label="Tag"
                                    :suggestions="tagSuggestions"
                                    @update:model-value="columnFilters.tag = $event; selectedTag = ''"
                                    @suggestion-selected="selectedTag = $event" />
                            </th>
                            <th v-if="showDocumentDetails" scope="col">
                                <AdminColumnFilter v-model="columnFilters.documentType" label="Loại tài liệu"
                                    :options="documentTypeOptions" />
                            </th>
                            <th v-if="showDocumentDetails" scope="col">
                                <AdminColumnFilter v-model="columnFilters.academicYear" label="Năm học"
                                    :suggestions="academicYearOptions" placeholder="Tìm năm học…" />
                            </th>
                            <th v-if="showImages" class="col-attachment" scope="col">
                                <AdminColumnFilter v-model="columnFilters.imagePresence" label="Ảnh"
                                    :options="presenceOptions" />
                            </th>
                            <th v-if="showDocumentDetails" class="col-attachment" scope="col">
                                <AdminColumnFilter v-model="columnFilters.filePresence" label="File"
                                    :options="presenceOptions" />
                            </th>
                            <th scope="col">
                                <AdminColumnFilter v-model="columnFilters.engagement" label="Tương tác"
                                    :options="engagementOptions" />
                            </th>
                            <th scope="col" class="col-status-heading">
                                <AdminColumnFilter v-model="statusFilter" label="Trạng thái" :options="statusOptions" />
                            </th>
                            <th scope="col" style="text-align: center;">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="!posts.length">
                            <td :colspan="tableColumnCount" class="posts-empty-state">
                                {{ loading ? 'Đang tải danh sách bài viết...' : 'Không có bài viết nào phù hợp.' }}
                            </td>
                        </tr>
                        <tr v-for="{ post, description, courses, tags, imageCount, imageUrls, fileCount } in tableRows"
                            :key="post._id" :id="`admin-post-${post._id}`" class="post-row" :class="{
                                'pinned-row': post.isPinned,
                                'selected-row': selectedPostIds.includes(post._id)
                            }" @click="toggleRowSelection(post._id, $event)">
                            <!-- Checkbox từng dòng -->
                            <td class="col-check">
                                <input type="checkbox" :value="post._id" v-model="selectedPostIds"
                                    :aria-label="`Chọn bài viết ${post.title || ''}`.trim()" />
                            </td>
                            <td class="col-main">
                                <div class="post-title-wrapper">
                                    <span v-if="post.isPinned" class="pin-tag">
                                        <Icon name="pin" :size="12" /> Đã ghim
                                    </span>
                                    <span v-if="(post.reportsCount || post.reportCount || 0) > 0"
                                        class="report-alert-tag">⚠️ Báo cáo</span>
                                    <a href="#" class="post-link" @click.prevent="openPostPreview(post)">
                                        <SearchHighlight :text="post.title || '—'"
                                            :query="searchFields.includes('title') ? search : ''" />
                                    </a>
                                </div>
                                <div class="post-meta">
                                    <SearchHighlight :text="post.author?.name || 'Vô danh'"
                                        :query="post.author?.name && searchFields.includes('author') ? search : ''" />
                                    <span>•</span>
                                    <span>{{ formatDate(post.createdAt) }}</span>
                                </div>
                            </td>
                            <td class="col-description">
                                <SearchHighlight expandable :text="description || '—'"
                                    :query="description && searchFields.includes('content') ? search : ''" />
                            </td>
                            <td v-if="isAllPostsTab">
                                <span class="badge-type">{{ post.type || 'Thảo luận' }}</span>
                            </td>
                            <td>
                                <span v-if="post.category?.trim()" class="badge-cat">{{ post.category }}</span>
                                <span v-else>—</span>
                            </td>
                            <td v-if="showCourses">
                                <div v-if="courses.length" class="post-topic-badges">
                                    <span v-for="course in courses" :key="course" class="badge-cat">{{ course }}</span>
                                </div>
                                <span v-else>—</span>
                            </td>
                            <td v-if="showTags">
                                <div v-if="tags.length" class="post-topic-badges">
                                    <span v-for="tag in tags" :key="tag" class="badge-cat">#{{ tag }}</span>
                                </div>
                                <span v-else>—</span>
                            </td>
                            <td v-if="showDocumentDetails">{{ post.documentType || '—' }}</td>
                            <td v-if="showDocumentDetails" class="col-year">{{ post.academicYear || '—' }}</td>
                            <td v-if="showImages" class="col-attachment">
                                <div v-if="imageUrls.length" class="post-image-previews" role="group"
                                    :aria-label="`${imageCount} ảnh đính kèm`">
                                    <button v-for="(url, index) in imageUrls.slice(0, 3)" :key="url" type="button"
                                        class="post-image-preview" :aria-label="`Xem ảnh ${index + 1} / ${imageCount}`"
                                        @click="openImageViewer(imageUrls, index)">
                                        <img :src="url" alt="" loading="lazy" decoding="async" />
                                        <span v-if="index === 2 && imageCount > 3" class="post-image-extra"
                                            aria-hidden="true">
                                            +{{ imageCount - 3 }}
                                        </span>
                                    </button>
                                </div>
                                <span v-else>—</span>
                            </td>
                            <td v-if="showDocumentDetails" class="col-attachment">{{ fileCount }}</td>
                            <td>
                                <div class="stat-item">
                                    <span title="Lượt thích"
                                        :aria-label="`${post.likeCount ?? post.likedBy?.length ?? 0} lượt thích`">
                                        <Icon name="heart" :size="13" /> {{ post.likeCount ?? post.likedBy?.length ?? 0
                                        }}
                                    </span>
                                    <span title="Bình luận" :aria-label="`${post.commentCount || 0} bình luận`">
                                        <Icon name="message" :size="13" /> {{ post.commentCount || 0 }}
                                    </span>
                                </div>
                            </td>
                            <td>
                                <AdminColumnFilter standalone :model-value="post.status"
                                    :class="['post-status-picker', post.status]" label="Trạng thái"
                                    :options="post.status === 'rejected' ? rejectedPostStatusOptions : postStatusOptions"
                                    :disabled="updatingId === post._id"
                                    @update:model-value="$event !== post.status && changeStatus(post, $event)" />
                            </td>
                            <td>
                                <div class="post-actions">
                                    <button class="action-btn pin-btn" :class="{ active: post.isPinned }"
                                        @click="togglePin(post)">
                                        <Icon name="pin" :size="13" />
                                        {{ post.isPinned ? 'Bỏ ghim' : 'Ghim' }}
                                    </button>
                                    <button class="action-btn view-btn" @click="openPostPreview(post)">
                                        <Icon name="arrow" :size="13" /> Xem
                                    </button>
                                    <button class="action-btn delete-btn" @click="removePost(post)">
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                                            stroke="currentColor" stroke-width="2">
                                            <path d="M3 6h18" />
                                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                        </svg> Xóa
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="pagination-footer">
                <AdminPagination :pagination="pagination" :visible-count="tableRows.length" :disabled="loading"
                    @change="changePage" />
            </div>
        </div>

        <!-- 4. THANH HÀNH ĐỘNG HÀNG LOẠT NỔI (FLOATING BULK BAR) -->
        <transition name="fade-slide">
            <div v-if="selectedPostIds.length > 0" class="bulk-action-bar">
                <div class="bulk-info">
                    Đã chọn <b>{{ selectedPostIds.length }}</b> bài viết
                </div>
                <div class="bulk-buttons">
                    <button class="action-btn approve-btn" @click="bulkUpdateStatus('published')">
                        ✓ Duyệt tất cả
                    </button>
                    <button class="action-btn warn-btn" @click="bulkUpdateStatus('hidden')">
                        ✕ Ẩn tất cả
                    </button>
                    <button class="action-btn delete-btn" @click="bulkDelete">
                        Xóa vĩnh viễn
                    </button>
                    <button class="action-btn cancel-btn" @click="selectedPostIds = []">
                        Bỏ chọn
                    </button>
                </div>
            </div>
        </transition>

        <!-- 5. Modal Xem Nhanh -->
        <PostImageViewer v-if="activeImage !== null" v-model:index="activeImage" :images="imageViewerUrls"
            @close="activeImage = null; imageViewerUrls = []" />

        <AdminPostPreviewModal v-if="previewPost" :post="previewPost" :format-date="formatDate"
            :busy="updatingId === previewPost._id" :status-error="previewStatusError" @close="previewPost = null"
            @status-change="changeStatus" @clear-status-error="previewStatusError = ''" />
    </section>
</template>

<style scoped>
.admin-shell {
    padding: 24px;
    margin: 0 auto;
    position: relative;
}

.admin-header-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
}

.admin-page-heading {
    font-size: 22px;
    font-weight: 700;
    color: #1e293b;
    margin: 0 0 6px 0;
}

.admin-page-subheading {
    font-size: 13.5px;
    color: #64748b;
    margin: 0;
}

.header-action-btns {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    margin-inline-start: auto;
    gap: 8px;
}

.btn-secondary,
.btn-refresh {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 500;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s;
}

.btn-secondary {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #1e293b;
}

/* Sửa đoạn hover cũ thành :not(:disabled) để khi mờ không bị đổi màu khi rê chuột vào */
.btn-secondary:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #94a3b8;
}

/* 👉 THÊM ĐOẠN NÀY ĐỂ LÀM MỜ VÀ ĐỔI CHUỘT THÀNH CẤM: */
.btn-secondary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    background: #f8fafc;
    border-color: #e2e8f0;
    color: #94a3b8;
}

.btn-refresh {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #334155;
}

.btn-refresh:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #94a3b8;
}

.admin-alert-error {
    padding: 12px 16px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #dc2626;
    border-radius: 8px;
    margin-bottom: 16px;
}

.posts-content-width {
    box-sizing: border-box;
    max-width: calc(var(--base-table-width) + 2px);
}

.posts-card {
    background: #ffffff;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    overflow: hidden;
    margin-bottom: 40px;
}

.posts-content-extended {
    margin-inline-end: -36px;
}

.top-pagination-bar {
    padding-inline: 20px;
    border-bottom: 1px solid #f1f5f9;
}

.filter-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 14px 20px;
    border-bottom: 1px solid #e2e8f0;
}

.search-box {
    flex: 1 1 410px;
    min-width: 0;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px 6px;
    border: 1px solid #dbe3ee;
    border-radius: 9px;
    background: #f8fafc;
}

.search-box:focus-within {
    border-color: #90abc8;
}

.search-entry {
    display: flex;
    flex: 1 1 140px;
    align-items: center;
    gap: 8px;
    padding-inline: 5px;
    min-width: 0;
}

.search-icon {
    flex-shrink: 0;
    color: #64748b;
}

.search-entry input {
    width: 100%;
    min-width: 0;
    padding: 4px 0;
    border: 0;
    outline: none;
    background: transparent;
    color: #334155;
    font: inherit;
    font-size: 13px;
}

.filter-actions,
.search-fields {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.search-fields {
    gap: 2px;
    padding-inline-start: 4px;
    border-inline-start: 1px solid #dbe3ee;
}

.search-field {
    position: relative;
    display: inline-flex;
    align-items: center;
    padding: 5px 8px;
    border-radius: 6px;
    color: #54647a;
    cursor: pointer;
    font-size: 12px;
    white-space: nowrap;
}

.search-field:has(input:checked) {
    background: #fff;
    box-shadow: 0 1px 3px #0f172a1a;
    color: #254e83;
    font-weight: 600;
}

.search-field:has(input:focus-visible) {
    outline: 2px solid #52749a;
    outline-offset: 1px;
}

.search-field input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
}

.posts-table .post-sort-heading {
    align-items: flex-start;
}

.pinned-filter {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 6px 10px;
    border: 1px solid #dbe3ee;
    border-radius: 8px;
    background: #fff;
    color: #475569;
    font: inherit;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
}

.pinned-filter:hover,
.pinned-filter[aria-pressed="true"] {
    border-color: #b6cae8;
    background: #eef4ff;
    color: #224b88;
}

.btn-reset {
    padding: 8px 14px;
    font-size: 13px;
    color: #64748b;
    background: transparent;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    cursor: pointer;
}

/* Cột checkbox */
.col-check {
    width: 40px;
    text-align: center;
}

.col-check input[type="checkbox"] {
    width: 16px;
    height: 16px;
    cursor: pointer;
    accent-color: #2563eb;
}

.col-header-flex {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.posts-count-pill {
    font-size: 11px;
    font-weight: 700;
    color: #2563eb;
    background: #eff6ff;
    border: 1px solid #dbeafe;
    padding: 1px 7px;
    border-radius: 999px;
}

.table-container,
.table-scrollbar-top {
    width: 100%;
    overflow-x: auto;
    scrollbar-width: thin;
    scrollbar-color: #a8b8ce #edf2f8;
    scroll-behavior: auto;
    overscroll-behavior-x: contain;
}

.table-container-fitted {
    overflow-x: hidden;
}

.table-scrollbar-top {
    height: 12px;
    overflow-y: hidden;
    border-bottom: 1px solid #e5ecf5;
}

.table-scrollbar-top>div {
    height: 1px;
}

.posts-table {
    --post-action-height: 30px;
    width: var(--base-table-width);
    table-layout: fixed;
    border-collapse: collapse;
    text-align: left;
}

.posts-table th {
    vertical-align: top;
    padding: 12px 14px;
    font-size: 12px;
    font-weight: 700;
    color: #334b67;
    background: #f1f5fa;
    border-bottom: 1px solid #dbe5f0;
}

.posts-table .col-status-heading {
    text-align: center;
}

.col-status-heading :deep(.column-filter-controls) {
    margin-inline: auto;
}

.posts-table td {
    overflow-wrap: anywhere;
    padding: 14px 14px;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: middle;
}

.post-actions {
    display: flex;
    width: max-content;
    max-width: 100%;
    margin-inline: auto;
    justify-content: center;
    align-items: center;
    gap: 5px;
}

.post-actions .action-btn {
    box-sizing: border-box;
    height: var(--post-action-height);
    flex-shrink: 0;
    justify-content: center;
    min-width: 63px;
    margin-inline-start: 0;
    white-space: nowrap;
}

.post-actions .pin-btn {
    min-width: 90px;
}

.posts-table .post-title-wrapper {
    flex-wrap: wrap;
    white-space: normal;
    overflow-wrap: anywhere;
}

.col-year,
.col-attachment {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.post-image-previews {
    display: flex;
    justify-content: center;
    gap: 3px;
}

.post-image-preview {
    position: relative;
    display: block;
    width: 23px;
    height: 23px;
    flex: 0 0 23px;
    box-sizing: border-box;
    padding: 0;
    border: 1px solid #cbd5e1;
    cursor: pointer;
    overflow: hidden;
    border-radius: 4px;
    background: #e2e8f0;
}

.post-image-preview:hover {
    border-color: #728bad;
}

.post-image-preview img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.post-image-extra {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: rgb(15 23 42 / 68%);
    color: #fff;
    font-size: 9px;
    font-weight: 700;
}

.posts-table .col-attachment {
    text-align: center;
    padding-inline: 10px;
}



.post-row {
    cursor: pointer;
    /* 👉 Thêm dòng này để hiện bàn tay khi rê chuột vào */
    transition: background-color 0.15s ease;
}

.post-row:hover {
    background: #e8f0f8;
}

.pinned-row {
    background: #faf5ff;
}

.selected-row,
.selected-row:hover {
    background: #d8e4f6;
}

.col-main {
    max-width: 360px;
}

.post-title-wrapper {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.pin-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    padding: 1px 6px;
    background: #f3e8ff;
    color: #7e22ce;
    border-radius: 4px;
    font-weight: 600;
}

.report-alert-tag {
    font-size: 11px;
    padding: 1px 6px;
    background: #fef2f2;
    color: #dc2626;
    border-radius: 4px;
    font-weight: 600;
}

.post-link {
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
    text-decoration: none;
}

.post-link:hover {
    color: #2563eb;
    text-decoration: underline;
}

.post-meta {
    display: flex;
    gap: 8px;
    margin-top: 4px;
    font-size: 12px;
    color: #64748b;
}

.post-topic-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    overflow-wrap: anywhere;
}

.badge-cat {
    padding: 3px 9px;
    font-size: 11.5px;
    font-weight: 600;
    color: #4f46e5;
    background: #eef2ff;
    border-radius: 6px;
}

.badge-type {
    padding: 2px 7px;
    font-size: 11px;
    font-weight: 500;
    border-radius: 5px;
    color: #0369a1;
    background: #f0f9ff;
}

.stat-item {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: #64748b;
}

.stat-item>span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.post-status-picker :deep(.column-filter-controls) {
    width: 103px;
    max-width: 100%;
    height: var(--post-action-height);
    margin-inline: auto;
}

.post-status-picker :deep(.column-filter-choice) {
    height: var(--post-action-height);
    padding: 4px 8px;
    gap: 5px;
    font-size: 12px;
    font-weight: 600;
}

.post-status-picker.published :deep(.column-filter-choice) {
    color: #166534;
    background: #f0fdf4;
    border-color: #bbf7d0;
}

.post-status-picker.pending :deep(.column-filter-choice) {
    color: #92400e;
    background: #fffbeb;
    border-color: #fde68a;
}

.post-status-picker.hidden :deep(.column-filter-choice),
.post-status-picker.rejected :deep(.column-filter-choice) {
    color: #475569;
    background: #f1f5f9;
    border-color: #dbe3ee;
}

.action-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 11px;
    font-size: 12px;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    border: 1px solid transparent;
    margin-left: 6px;
}

.pin-btn {
    color: #64748b;
    background: #f8fafc;
    border-color: #cbd5e1;
}

.pin-btn.active {
    color: #7e22ce;
    background: #f3e8ff;
    border-color: #d8b4fe;
}

.view-btn {
    color: #2563eb;
    background: #eff6ff;
    border-color: #dbeafe;
}

.delete-btn {
    color: #dc2626;
    background: #fef2f2;
    border-color: #fee2e2;
}

.approve-btn {
    color: #15803d;
    background: #f0fdf4;
    border-color: #bbf7d0;
}

.warn-btn {
    color: #b45309;
    background: #fffbeb;
    border-color: #fde68a;
}

.cancel-btn {
    color: #64748b;
    background: #f1f5f9;
    border-color: #e2e8f0;
}

/* Thanh tác vụ hàng loạt nổi cố định ở dưới */
.bulk-action-bar {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background: #1e293b;
    color: #ffffff;
    padding: 12px 20px;
    border-radius: 30px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
    display: flex;
    align-items: center;
    gap: 16px;
    z-index: 100;
}

.bulk-info {
    font-size: 13.5px;
}

.bulk-info b {
    color: #60a5fa;
}

.bulk-buttons {
    display: flex;
    align-items: center;
    gap: 8px;
}

/* Animation thanh nổi */
.fade-slide-enter-active,
.fade-slide-leave-active {
    transition: all 0.3s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
    opacity: 0;
    transform: translate(-50%, 20px);
}

.posts-empty-state {
    padding: 40px 20px;
    text-align: center;
    color: #94a3b8;
}

.pagination-footer {
    padding-inline: 20px;
    border-top: 1px solid #f1f5f9;
}

.spin-icon {
    animation: spin 1s linear infinite;
}

@keyframes spin {
    from {
        transform: rotate(0deg);
    }

    to {
        transform: rotate(360deg);
    }
}
</style>
