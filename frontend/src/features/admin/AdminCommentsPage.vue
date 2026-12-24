<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { getAdminComments, updateAdminContent } from '../../api/admin.js'
import Icon from '../../components/Icon.vue'
import SearchHighlight from '../../components/SearchHighlight.vue'
import { colorFor, initials } from '../../utils/formatters.js'
import PostImageViewer from '../user/posts/PostImageViewer.vue'
import AdminPagination from './AdminPagination.vue'
import { focusAdminRow } from './focusAdminRow.js'

const props = defineProps({ focusId: { type: String, default: '' } })
const emit = defineEmits(['toast'])

const comments = ref([])
const pagination = ref({ page: 1, total: 0, totalPages: 1 })
const search = ref('')
const status = ref('all')
const loading = ref(true)
const updatingId = ref('')
const selectedId = ref('')
const error = ref('')
const imageUrls = ref([])
const activeImage = ref(0)
const listStart = ref(null)
const statusFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'published', label: 'Đang hiển thị' },
    { value: 'hidden', label: 'Đã ẩn' },
    { value: 'reported', label: 'Báo cáo chờ xử lý', icon: 'flag' },
]
let pendingFocusId = props.focusId
let requestId = 0
let unmounted = false

async function loadComments(page = pagination.value.page) {
    const request = ++requestId
    const focus = pendingFocusId
    loading.value = true
    error.value = ''
    try {
        const result = await getAdminComments({ page, search: search.value, status: status.value, focus })
        if (request !== requestId) return
        if (!focus && page > result.pagination.totalPages) {
            return await loadComments(result.pagination.totalPages)
        }
        comments.value = result.comments
        pagination.value = result.pagination
        pendingFocusId = ''

        if (focus) {
            if (comments.value.some((comment) => comment._id === focus)) {
                selectedId.value = focus
                await focusAdminRow(`admin-comment-${focus}`)
            } else {
                error.value = 'Không tìm thấy bình luận được báo cáo. Bình luận có thể đã bị xóa.'
            }
        } else if (!comments.value.some((comment) => comment._id === selectedId.value)) {
            selectedId.value = ''
        }
    } catch (err) {
        if (request === requestId) error.value = err.message || 'Không thể tải danh sách bình luận.'
    } finally {
        if (request === requestId) loading.value = false
    }
}

async function changePage(page) {
    await loadComments(page)
    listStart.value?.scrollIntoView({ block: 'start', inline: 'nearest' })
}

function selectComment(id) {
    selectedId.value = selectedId.value === id ? '' : id
}

function selectRow(id, event) {
    if (!event.target.closest('a, button, input')) selectComment(id)
}

async function changeStatus(comment) {
    if (updatingId.value || loading.value) return
    const nextStatus = comment.status === 'hidden' ? 'published' : 'hidden'
    updatingId.value = comment._id
    error.value = ''
    try {
        const result = await updateAdminContent('comment', comment._id, nextStatus)
        if (unmounted) return
        comment.status = result.status
        emit('toast', nextStatus === 'hidden' ? 'Đã ẩn bình luận.' : 'Đã hiển thị lại bình luận.')
        await loadComments()
    } catch (err) {
        if (!unmounted) error.value = err.message || 'Không thể cập nhật trạng thái bình luận.'
    } finally {
        updatingId.value = ''
    }
}

function openImages(images) {
    activeImage.value = 0
    imageUrls.value = images.map(({ url }) => url).filter(Boolean)
}

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

watch([search, status], (_filters, _previous, onCleanup) => {
    pendingFocusId = ''
    requestId += 1
    loading.value = true
    const timer = setTimeout(() => loadComments(1), 250)
    onCleanup(() => clearTimeout(timer))
})

onMounted(() => loadComments())
onUnmounted(() => {
    unmounted = true
    requestId += 1
})
</script>

<template>
    <section class="admin-shell comments-page" aria-labelledby="comments-title">
        <header class="comments-header">
            <div class="heading-content">
                <div class="heading-icon">
                    <Icon name="message" :size="24" />
                </div>
                <div>
                    <h1 id="comments-title">Quản lý bình luận</h1>
                    <p>Tìm kiếm và kiểm duyệt bình luận trên diễn đàn.</p>
                </div>
            </div>
            <button type="button" class="refresh-button" :disabled="loading || !!updatingId" @click="loadComments()">
                <Icon name="refresh" :size="16" /> Làm mới
            </button>
        </header>

        <p v-if="error" class="comments-error" role="alert">{{ error }}</p>

        <div ref="listStart" class="comments-card" :aria-busy="loading">
            <div class="comments-toolbar">
                <div class="status-filters" role="group" aria-label="Lọc theo trạng thái">
                    <button v-for="filter in statusFilters" :key="filter.value" type="button"
                        :aria-pressed="status === filter.value" :disabled="!!updatingId" @click="status = filter.value">
                        <Icon v-if="filter.icon" :name="filter.icon" :size="14" />
                        {{ filter.label }}
                    </button>
                </div>
                <label class="search-field">
                    <span class="sr-only">Tìm bình luận</span>
                    <Icon name="search" :size="17" />
                    <input v-model="search" type="search" maxlength="120" :disabled="!!updatingId"
                        placeholder="Tìm theo nội dung, tác giả hoặc bài viết" />
                </label>
            </div>
            <div class="table-viewport">
                <table role="table" aria-label="Danh sách bình luận">
                    <colgroup>
                        <col class="selection-col" />
                        <col class="content-col" />
                        <col class="author-col" />
                        <col class="post-col" />
                        <col class="status-col" />
                        <col class="actions-col" />
                    </colgroup>
                    <thead role="rowgroup">
                        <tr role="row">
                            <th scope="col" role="columnheader"><span class="sr-only">Chọn</span></th>
                            <th scope="col" role="columnheader">Nội dung bình luận</th>
                            <th scope="col" role="columnheader">Tác giả</th>
                            <th scope="col" role="columnheader">Bài viết</th>
                            <th scope="col" role="columnheader">Trạng thái</th>
                            <th scope="col" role="columnheader">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody role="rowgroup">
                        <tr v-if="!comments.length" class="empty-row" role="row">
                            <td colspan="6" class="empty-state" role="cell">
                                <span class="empty-icon">
                                    <Icon :name="loading ? 'refresh' : 'message'" :size="23" />
                                </span>
                                <span>{{ loading ? 'Đang tải bình luận…' : 'Không có bình luận phù hợp.' }}</span>
                            </td>
                        </tr>
                        <tr v-for="comment in comments" :key="comment._id" :id="`admin-comment-${comment._id}`"
                            class="comment-row" role="row" :class="{ 'selected-row': selectedId === comment._id }"
                            @click="selectRow(comment._id, $event)">
                            <td class="selection-cell" role="cell">
                                <input type="checkbox" :checked="selectedId === comment._id"
                                    :aria-label="`Chọn bình luận của ${comment.author?.name || 'người dùng ẩn danh'}`"
                                    @change="selectComment(comment._id)" />
                            </td>
                            <td class="content-cell" role="cell">
                                <div class="comment-meta">
                                    <span class="comment-kind" :class="{ 'is-reply': comment.parent }">{{ comment.parent
                                        ? 'Phản hồi' : 'Bình luận gốc' }}</span>
                                    <time v-if="comment.createdAt" :datetime="comment.createdAt">
                                        {{ dateFormatter.format(new Date(comment.createdAt)) }}
                                    </time>
                                </div>
                                <SearchHighlight v-if="comment.body" :text="comment.body" :query="search" expandable />
                                <button v-if="comment.images?.length" type="button" class="image-link"
                                    @click="openImages(comment.images)">
                                    <Icon name="image" :size="15" /> Xem {{ comment.images.length }} ảnh
                                </button>
                                <span v-if="!comment.body && !comment.images?.length" class="muted">—</span>
                            </td>
                            <td class="author-cell" role="cell">
                                <div class="author-details">
                                    <span class="author-avatar" :class="colorFor(comment.author?.name || '')"
                                        aria-hidden="true">
                                        {{ initials(comment.author?.name || 'Vô danh') }}
                                    </span>
                                    <div>
                                        <strong>
                                            <SearchHighlight :text="comment.author?.name || 'Vô danh'"
                                                :query="search" />
                                        </strong>
                                        <small v-if="comment.author?.email" class="muted author-email">{{
                                            comment.author.email }}</small>
                                    </div>
                                </div>
                            </td>
                            <td class="post-cell" role="cell">
                                <RouterLink v-if="comment.post?._id" class="post-link"
                                    :to="{ name: 'admin-posts', query: { focus: comment.post._id, ...(comment.post.type === 'Tài liệu' ? { type: 'documents' } : {}) } }">
                                    <Icon :name="comment.post.type === 'Tài liệu' ? 'book' : 'message'" :size="15" />
                                    <span>
                                        <SearchHighlight :text="comment.post.title || 'Bài viết'" :query="search" />
                                    </span>
                                    <Icon name="arrow" :size="13" />
                                </RouterLink>
                                <span v-else class="muted">Bài viết không còn</span>
                            </td>
                            <td class="status-cell" role="cell">
                                <span class="status-pill" :class="{ 'is-hidden': comment.status === 'hidden' }">
                                    {{ comment.status === 'hidden' ? 'Đã ẩn' : 'Đang hiển thị' }}
                                </span>
                                <span v-if="comment.pendingReports" class="reports-count">
                                    <Icon name="flag" :size="13" /> {{ comment.pendingReports }} báo cáo chờ xử lý
                                </span>
                            </td>
                            <td class="action-cell" role="cell">
                                <button type="button" class="moderation-button"
                                    :class="{ 'btn-hide': comment.status !== 'hidden' }"
                                    :disabled="loading || !!updatingId" @click="changeStatus(comment)">
                                    {{ updatingId === comment._id ? 'Đang cập nhật…' : comment.status === 'hidden' ?
                                    'Hiện lại' : 'Ẩn bình luận' }}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div class="pagination-row">
                <AdminPagination :pagination="pagination" :visible-count="comments.length"
                    :disabled="loading || !!updatingId" @change="changePage" />
            </div>
        </div>

        <PostImageViewer v-if="imageUrls.length" v-model:index="activeImage" :images="imageUrls"
            @close="imageUrls = []" />
    </section>
</template>

<style scoped>
.comments-page {
    --comment-text: #182638;
    --comment-muted: #546478;
    --comment-border: #e3e9ef;
    --comment-accent: #137459;
    display: grid;
    gap: 20px;
    max-width: 1540px;
    margin-inline: auto;
    color: var(--comment-text);
}

.comments-header,
.heading-content {
    display: flex;
    align-items: center;
    gap: 14px;
}

.comments-header {
    justify-content: space-between;
    flex-wrap: wrap;
    padding-block: 10px 2px;
}

.heading-icon,
.empty-icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 48px;
    height: 48px;
    border: 1px solid #d1eae0;
    border-radius: 14px;
    background: #eaf7f0;
    color: var(--comment-accent);
}

.comments-header h1 {
    margin: 0;
    font-size: clamp(22px, 2.4vw, 30px);
    font-weight: 750;
    line-height: 1.2;
    letter-spacing: -.025em;
}

.comments-header p {
    margin: 5px 0 0;
    color: var(--comment-muted);
    font-size: 14px;
}

.comments-error {
    margin: 0;
    padding: 11px 14px;
    border: 1px solid #fecaca;
    border-radius: 10px;
    background: #fff1f2;
    color: #991b1b;
}

.comments-card {
    container: comment-list / inline-size;
    overflow: hidden;
    border: 1px solid var(--comment-border);
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 3px 12px #1e314207;
    scroll-margin-top: 78px;
}

.comments-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 20px;
    padding: 14px 17px;
    border-bottom: 1px solid var(--comment-border);
}

.status-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px;
    border: 1px solid #e8edf1;
    border-radius: 10px;
    background: #f4f7f9;
}

.status-filters button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 32px;
    padding: 4px 10px;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: var(--comment-muted);
    font: inherit;
    font-size: 13px;
    font-weight: 650;
    cursor: pointer;
}

.status-filters button:hover:not(:disabled) {
    background: #eaf0f3;
    color: var(--comment-text);
}

.status-filters button[aria-pressed='true'] {
    border-color: #d3e8de;
    background: #fff;
    color: #17624b;
    box-shadow: 0 1px 2px #163a2d12;
}

.search-field {
    position: relative;
    flex: 1 1 240px;
    max-width: 370px;
    min-width: 0;
}

.search-field svg {
    position: absolute;
    inset: 50% auto auto 12px;
    transform: translateY(-50%);
    color: var(--comment-muted);
    pointer-events: none;
}

.search-field input {
    width: 100%;
    min-height: 42px;
    padding: 8px 10px 8px 37px;
    border: 1px solid #d7e1e8;
    border-radius: 9px;
    background: #fff;
    color: var(--comment-text);
    font: inherit;
    font-size: 13px;
}

.search-field input::placeholder {
    color: #606f80;
}

.comments-page :is(button, a, input):focus-visible {
    outline: 2px solid var(--comment-accent);
    outline-offset: 2px;
}

.pagination-row {
    padding: 3px 15px;
    border-top: 1px solid var(--comment-border);
}

table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 13.5px;
}

.selection-col {
    width: 45px;
}

.author-col {
    width: 21%;
}

.post-col {
    width: 22%;
}

.status-col {
    width: 146px;
}

.actions-col {
    width: 128px;
}

th,
td {
    text-align: start;
    overflow-wrap: anywhere;
}

th {
    padding: 11px 12px;
    border-bottom: 1px solid var(--comment-border);
    background: #f8fafb;
    color: #46566a;
    font-size: 12.5px;
    font-weight: 700;
}

td {
    padding: 15px 12px;
    vertical-align: top;
}

tbody tr+tr {
    border-top: 1px solid #edf1f5;
}

.selection-cell {
    padding-inline: 0;
    text-align: center;
}

.selection-cell input {
    width: 16px;
    height: 16px;
    margin: 3px 0 0;
    accent-color: var(--comment-accent);
    cursor: pointer;
}

.comment-row {
    cursor: pointer;
}

.comment-row:hover {
    background: #f8fafb;
}

.comment-row.selected-row {
    background: #ecf8f2;
}

.comment-row.selected-row .selection-cell {
    box-shadow: inset 3px 0 var(--comment-accent);
}

.comment-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px 9px;
    margin-bottom: 6px;
    color: var(--comment-muted);
    font-size: 12px;
}

.comment-kind {
    padding: 2px 7px;
    border-radius: 5px;
    background: #eff3f6;
    color: #4a586a;
    font-size: 11.5px;
    font-weight: 650;
}

.comment-kind.is-reply {
    background: #eeeffa;
    color: #524699;
}

.content-cell :deep(.description-text) {
    color: var(--comment-text);
    font-size: 13.5px;
    line-height: 1.55;
}

.author-details {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    line-height: 1.4;
}

.author-details strong {
    font-size: 13px;
    font-weight: 680;
}

.author-avatar {
    display: grid;
    flex: 0 0 32px;
    height: 32px;
    place-items: center;
    border-radius: 10px;
    background: #e6f3ee;
    color: #17634d;
    font-size: 11px;
    font-weight: 750;
}

.author-avatar.peach {
    background: #fbeee4;
    color: #80452a;
}

.author-avatar.blue {
    background: #e8f0fa;
    color: #2a5190;
}

.author-avatar.purple {
    background: #f1eafa;
    color: #62438b;
}

.muted {
    color: var(--comment-muted);
}

.author-email {
    display: block;
    margin-top: 3px;
    font-size: 11.5px;
}

.post-link,
.image-link {
    display: inline-flex;
    align-items: flex-start;
    gap: 5px;
    color: #205a80;
    font-size: 13px;
    font-weight: 650;
    line-height: 1.45;
}

.post-link svg,
.reports-count svg {
    flex-shrink: 0;
    margin-top: 2px;
}

.post-link:hover,
.image-link:hover {
    text-decoration: underline;
}

.image-link {
    align-items: center;
    margin-top: 7px;
    padding: 4px 7px;
    border: 1px solid #dce6ee;
    border-radius: 6px;
    background: #f6f9fb;
    cursor: pointer;
}

.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: 50px;
    background: #e9f7ee;
    color: #196044;
    font-size: 11.5px;
    font-weight: 700;
}

.status-pill::before {
    content: '';
    flex: 0 0 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}

.status-pill.is-hidden {
    background: #eef0f4;
    color: #49576b;
}

.reports-count {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    margin-top: 7px;
    color: #8d4b13;
    font-size: 11.5px;
    font-weight: 650;
    line-height: 1.3;
}

.refresh-button,
.moderation-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 38px;
    padding: 7px 11px;
    border: 1px solid #d6e2e8;
    border-radius: 8px;
    background: #fff;
    color: #37495c;
    font: inherit;
    font-size: 13px;
    font-weight: 650;
    cursor: pointer;
}

.refresh-button:hover:not(:disabled) {
    background: #f0f5f7;
}

.moderation-button {
    min-height: 32px;
    padding: 5px 9px;
    border-color: #cce7da;
    color: #17624b;
}

.moderation-button:hover:not(:disabled) {
    background: #eaf7f0;
}

.moderation-button.btn-hide {
    border-color: #f0d8da;
    color: #a42e3a;
}

.moderation-button.btn-hide:hover:not(:disabled) {
    background: #fff1f2;
}

.comments-page button:disabled {
    opacity: .55;
    cursor: default;
}

.empty-state {
    padding: 42px 16px;
    text-align: center;
    color: var(--comment-muted);
}

.empty-icon {
    margin: 0 auto 10px;
}

.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}

@container comment-list (max-width: 820px) {
    .comments-toolbar {
        padding: 12px;
    }

    .search-field {
        max-width: none;
    }

    .table-viewport {
        padding: 10px;
        background: #f8fafb;
    }

    table,
    tbody,
    .empty-row,
    .empty-state {
        display: block;
    }

    colgroup {
        display: none;
    }

    thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }

    .comment-row {
        display: grid;
        grid-template-columns: 22px minmax(0, 1fr) auto;
        gap: 9px 10px;
        padding: 12px;
        border: 1px solid var(--comment-border);
        border-radius: 12px;
        background: #fff;
    }

    tbody .comment-row+.comment-row {
        margin-top: 8px;
        border-top-color: var(--comment-border);
    }

    .comment-row.selected-row {
        border-color: #95cdb5;
    }

    .comment-row.selected-row .selection-cell {
        box-shadow: none;
    }

    .comment-row td {
        display: block;
        min-width: 0;
        padding: 0;
    }

    .selection-cell {
        grid-area: 1 / 1;
    }

    .content-cell {
        grid-area: 1 / 2 / auto / -1;
    }

    .author-cell {
        grid-area: 2 / 2 / auto / -1;
    }

    .post-cell {
        grid-area: 3 / 2 / auto / -1;
    }

    .status-cell {
        grid-area: 4 / 2;
    }

    .action-cell {
        grid-area: 4 / 3;
        align-self: end;
        justify-self: end;
    }

    .author-details {
        align-items: center;
    }

    .author-avatar {
        flex-basis: 28px;
        height: 28px;
        border-radius: 8px;
    }
}

@container comment-list (max-width: 300px) {
    .comment-row {
        grid-template-columns: 22px minmax(0, 1fr);
    }

    .action-cell {
        grid-area: 5 / 2;
        justify-self: start;
    }
}

@media (max-width: 600px) {
    .comments-page {
        gap: 13px;
    }

    .heading-content {
        gap: 9px;
    }

    .heading-icon {
        width: 38px;
        height: 38px;
        border-radius: 10px;
    }

    .heading-icon svg {
        width: 20px;
        height: 20px;
    }

    .comments-header p {
        font-size: 13px;
    }
}
</style>
