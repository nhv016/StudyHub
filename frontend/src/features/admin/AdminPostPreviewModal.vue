<script setup>
import { ref, computed, nextTick, watch } from 'vue'
import Icon from '../../components/Icon.vue'
import PostAttachment from '../user/posts/PostAttachment.vue'
import { formatAdminDisplayName, mapPost } from '../../utils/formatters.js'

const props = defineProps({
    post: { type: Object, required: true },
    formatDate: { type: Function, required: true },
    busy: Boolean,
    statusError: { type: String, default: '' },
})

const emit = defineEmits(['close', 'status-change', 'navigate-reports', 'clear-status-error'])

// Tab điều hướng: 'content' | 'history' | 'reports'
const currentTab = ref('content')
const documentPost = computed(() => mapPost(props.post))
const attachmentStatus = ref('')

// Danh sách lịch sử chỉnh sửa / kiểm duyệt (lấy từ dữ liệu bài viết hoặc fallback dữ liệu hệ thống)
const editHistory = computed(() => {
    if (props.post.history && props.post.history.length > 0) return props.post.history
    if (props.post.editHistory && props.post.editHistory.length > 0) return props.post.editHistory

    // Dữ liệu mẫu chuẩn audit trail nếu backend lưu theo các mốc chính
    return [
        {
            action: 'Tạo bài viết ban đầu',
            user: props.post.author?.name || 'Tác giả',
            time: props.post.createdAt,
            note: 'Sinh viên hoàn thành tạo bài viết trên diễn đàn'
        },
        props.post.updatedAt && props.post.updatedAt !== props.post.createdAt ? {
            action: 'Chỉnh sửa nội dung',
            user: props.post.author?.name || 'Tác giả',
            time: props.post.updatedAt,
            note: 'Cập nhật lại tiêu đề hoặc nội dung bài thảo luận'
        } : null,
        props.post.moderationReason ? {
            action: `Kiểm duyệt bài viết (${props.post.status})`,
            user: 'Ban Quản Trị StudyHub',
            time: props.post.updatedAt || new Date(),
            note: `Lý do xử lý: ${props.post.moderationReason}`
        } : null
    ].filter(Boolean)
})

// Danh sách báo cáo vi phạm của bài viết này
const postReports = computed(() => {
    return props.post.reports || props.post.reportList || []
})

function handleApprove() {
    emit('status-change', props.post, 'published')
}

const showHideForm = ref(false)
const selectedReason = ref('')
const moderationNote = ref('')
const attemptedHide = ref(false)
const hideTrigger = ref(null)
const hideHeading = ref(null)
const reasonFields = ref(null)
const noteField = ref(null)
const ownReason = computed(() => selectedReason.value === 'other')
const reasonMissing = computed(() => attemptedHide.value && !selectedReason.value)
const noteMissing = computed(() => attemptedHide.value && ownReason.value && !moderationNote.value.trim())

const presetReasons = [
    'Nội dung vi phạm tiêu chuẩn cộng đồng',
    'Bài viết trùng lặp hoặc spam',
    'Vi phạm bản quyền tài liệu',
    'Nội dung lạc đề hoặc sai chuyên mục',
    'Ngôn từ không phù hợp trong môi trường học đường',
]
const hideReasons = [
    ...presetReasons.map(reason => ({ label: reason, value: reason })),
    { label: 'Lý do khác', value: 'other' },
]

async function openHideForm() {
    currentTab.value = 'content'
    showHideForm.value = true
    await nextTick()
    hideHeading.value?.focus()
}

function resetHideForm() {
    showHideForm.value = false
    selectedReason.value = ''
    moderationNote.value = ''
    attemptedHide.value = false
}

async function cancelHide() {
    resetHideForm()
    emit('clear-status-error')
    await nextTick()
    hideTrigger.value?.focus()
}

function submitHide() {
    if (props.busy) return
    attemptedHide.value = true
    if (reasonMissing.value) return reasonFields.value?.querySelector('input')?.focus()
    if (noteMissing.value) return noteField.value?.focus()

    const note = moderationNote.value.trim()
    const finalReason = ownReason.value ? note : [selectedReason.value, note && `Ghi chú: ${note}`].filter(Boolean).join(' - ')
    emit('status-change', props.post, 'hidden', finalReason)
}

watch(() => props.post.status, (status) => {
    if (status === 'hidden') resetHideForm()
})
</script>

<template>
    <div class="modal-backdrop" @click.self="!busy && emit('close')">
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="admin-post-preview-title"
            @keydown.esc.stop="!busy && emit('close')">
            <!-- Header Modal -->
            <div class="modal-header">
                <div>
                    <span class="preview-badge-cat">{{ post.category }}</span>
                    <h2 id="admin-post-preview-title" class="preview-title">{{ post.title }}</h2>
                    <div class="preview-meta">
                        <span>Tác giả: <b>{{ post.author?.name || 'Vô danh' }}</b></span>
                        <span>•</span>
                        <span>Ngày đăng: {{ formatDate(post.createdAt) }}</span>
                        <span>•</span>
                        <span :class="['preview-status-pill', post.status]">{{ post.status }}</span>
                    </div>
                </div>
                <button type="button" class="modal-close" aria-label="Đóng" :disabled="busy"
                    @click="emit('close')">×</button>
            </div>

            <!-- Thanh Tabs Chuyển Đổi -->
            <div class="modal-tabs-nav">
                <button type="button" class="tab-btn" :class="{ active: currentTab === 'content' }" :disabled="busy"
                    @click="currentTab = 'content'">
                    <Icon name="book" :size="15" />
                    <span>Nội dung bài viết</span>
                </button>
                <button type="button" class="tab-btn" :class="{ active: currentTab === 'history' }" :disabled="busy"
                    @click="currentTab = 'history'">
                    <Icon name="history" :size="15" />
                    <span>Lịch sử chỉnh sửa & kiểm duyệt</span>
                    <span class="tab-count">{{ editHistory.length }}</span>
                </button>
                <button type="button" class="tab-btn" :class="{ active: currentTab === 'reports' }" :disabled="busy"
                    @click="currentTab = 'reports'">
                    <Icon name="flag" :size="15" />
                    <span>Lịch sử báo cáo</span>
                    <span v-if="post.reportsCount || post.reportCount || postReports.length" class="tab-count alert">
                        {{ post.reportsCount || post.reportCount || postReports.length }}
                    </span>
                </button>
            </div>

            <!-- Thân Modal theo từng Tab -->
            <div class="modal-body">
                <!-- TAB 1: NỘI DUNG -->
                <div v-if="currentTab === 'content'">
                    <div class="post-content-view">
                        {{ post.content || post.body || 'Bài viết không có nội dung văn bản.' }}
                    </div>

                    <PostAttachment
                        v-if="post.type === 'Tài liệu' && (documentPost.file || documentPost.attachments.length)"
                        :post="documentPost" @toast="attachmentStatus = $event" />
                    <p v-if="attachmentStatus" role="status">{{ attachmentStatus }}</p>

                    <form v-if="showHideForm" class="hide-form" aria-labelledby="hide-post-heading" :aria-busy="busy"
                        novalidate @submit.prevent="submitHide">
                        <header class="hide-form-header">
                            <span class="hide-form-icon">
                                <Icon name="flag" :size="18" />
                            </span>
                            <div>
                                <h3 id="hide-post-heading" ref="hideHeading" tabindex="-1">Ẩn bài viết</h3>
                                <p>Bài viết sẽ bị ẩn khỏi diễn đàn. Lý do được lưu trong lịch sử kiểm duyệt.</p>
                            </div>
                        </header>

                        <fieldset ref="reasonFields" class="hide-reason-field" :disabled="busy"
                            :aria-describedby="reasonMissing ? 'hide-reason-error' : undefined">
                            <legend>Lý do ẩn bài</legend>
                            <div class="hide-reason-options">
                                <label v-for="reason in hideReasons" :key="reason.value" class="hide-reason-option"
                                    :class="{ 'is-selected': selectedReason === reason.value }">
                                    <input v-model="selectedReason" type="radio" name="hide-post-reason"
                                        :value="reason.value" required />
                                    <span>{{ reason.label }}</span>
                                </label>
                            </div>
                            <p v-if="reasonMissing" id="hide-reason-error" class="hide-form-error" role="alert">Hãy chọn
                                một lý do ẩn bài.</p>
                        </fieldset>

                        <div class="hide-note-field">
                            <label for="hide-post-note">{{ ownReason ? 'Chi tiết lý do' : 'Ghi chú bổ sung' }}
                                <span>{{ ownReason ? '(bắt buộc)' : '(không bắt buộc)' }}</span>
                            </label>
                            <textarea id="hide-post-note" ref="noteField" v-model="moderationNote" rows="2"
                                :disabled="busy" :required="ownReason" :aria-invalid="noteMissing"
                                :aria-describedby="noteMissing ? 'hide-note-error' : undefined"
                                :placeholder="ownReason ? 'Nhập lý do cụ thể' : 'Nhập thông tin cần ghi thêm'" />
                            <p v-if="noteMissing" id="hide-note-error" class="hide-form-error" role="alert">Hãy nhập chi
                                tiết lý do ẩn bài.</p>
                        </div>

                        <div class="hide-form-actions">
                            <p v-if="statusError" class="hide-form-error" role="alert">{{ statusError }}</p>
                            <button type="button" class="action-btn cancel-btn" :disabled="busy"
                                @click="cancelHide">Hủy</button>
                            <button type="submit" class="action-btn delete-btn" :disabled="busy">
                                {{ busy ? 'Đang ẩn bài…' : 'Xác nhận ẩn bài' }}
                            </button>
                        </div>
                    </form>
                </div>

                <!-- TAB 2: LỊCH SỬ CHỈNH SỬA & KIỂM DUYỆT (TIMELINE) -->
                <div v-else-if="currentTab === 'history'" class="timeline-container">
                    <div class="timeline-wrapper">
                        <div v-for="(item, idx) in editHistory" :key="idx" class="timeline-item">
                            <div class="timeline-dot"></div>
                            <div class="timeline-content">
                                <div class="timeline-header">
                                    <strong class="timeline-action">{{ item.action }}</strong>
                                    <span class="timeline-time">{{ formatDate(item.time) }}</span>
                                </div>
                                <div class="timeline-user">Thực hiện bởi: <b>{{ formatAdminDisplayName(item.actor?.name
                                        || item.user || "Hệ thống") }}</b></div>
                                <p v-if="item.note" class="timeline-note">{{ item.note }}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- TAB 3: LỊCH SỬ BÁO CÁO VI PHẠM -->
                <div v-else-if="currentTab === 'reports'" class="reports-tab-view">
                    <div v-if="postReports.length === 0 && !(post.reportsCount || post.reportCount)"
                        class="reports-empty">
                        <Icon name="flag" :size="32" style="opacity: 0.25; margin-bottom: 8px;" />
                        <p>Bài viết này chưa nhận báo cáo vi phạm nào từ sinh viên.</p>
                    </div>

                    <div v-else class="reports-list">
                        <!-- Trường hợp có danh sách chi tiết -->
                        <div v-if="postReports.length > 0">
                            <div v-for="(rep, idx) in postReports" :key="idx" class="report-item-card">
                                <div class="report-item-top">
                                    <span class="report-badge-reason">{{ rep.reason || 'Nội dung không phù hợp'
                                    }}</span>
                                    <span class="report-date">{{ formatDate(rep.createdAt) }}</span>
                                </div>
                                <p class="report-desc">"{{ rep.description || rep.detail || 'Không có mô tả chi tiết'
                                }}"</p>
                                <div class="reporter-info">
                                    Người gửi báo cáo: <b>{{ rep.reporter?.name || 'Sinh viên ẩn danh' }}</b>
                                </div>
                            </div>
                        </div>

                        <!-- Trường hợp hiển thị số lượng tổng quát -->
                        <div v-else class="report-item-card alert-summary">
                            <div class="report-item-top">
                                <strong style="color: #dc2626;">⚠️ Đang có {{ post.reportsCount || post.reportCount }}
                                    phản ánh vi phạm</strong>
                            </div>
                            <p class="report-desc">
                                Bài viết này đã bị sinh viên gửi cờ cảnh báo vi phạm. Bạn có thể chuyển sang mục Báo cáo
                                trên thanh điều hướng để xử lý các phản ánh vi phạm liên quan.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Footer Modal -->
            <div class="modal-footer">
                <a :href="`/?post=${post._id}`" target="_blank" class="action-btn view-btn">
                    Mở ngoài diễn đàn ↗
                </a>
                <div class="footer-actions-group">
                    <button v-if="post.status !== 'published' && !showHideForm" type="button"
                        class="action-btn approve-btn" :disabled="busy" @click="handleApprove">
                        ✓ Duyệt bài đăng
                    </button>
                    <button v-if="post.status !== 'hidden' && (!showHideForm || currentTab !== 'content')"
                        ref="hideTrigger" type="button" class="action-btn delete-btn" :disabled="busy"
                        @click="openHideForm">
                        <Icon name="flag" :size="14" /> Ẩn bài viết
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999;
    padding: 20px;
}

.modal-card {
    background: #ffffff;
    width: 100%;
    max-width: 720px;
    border-radius: 12px;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    max-height: 90vh;
}

.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding: 18px 24px 14px 24px;
    border-bottom: 1px solid #f1f5f9;
}

.preview-badge-cat {
    font-size: 11px;
    font-weight: 600;
    color: #4f46e5;
    background: #eef2ff;
    padding: 2px 8px;
    border-radius: 4px;
}

.preview-title {
    font-size: 18px;
    font-weight: 700;
    color: #1e293b;
    margin: 8px 0 6px 0;
}

.preview-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #64748b;
}

.preview-status-pill {
    padding: 1px 7px;
    border-radius: 12px;
    font-weight: 600;
    font-size: 11px;
    text-transform: capitalize;
}

.preview-status-pill.published {
    background: #f0fdf4;
    color: #16a34a;
}

.preview-status-pill.pending {
    background: #fffbeb;
    color: #d97706;
}

.preview-status-pill.hidden {
    background: #fef2f2;
    color: #dc2626;
}

.modal-close {
    border: none;
    background: transparent;
    font-size: 24px;
    color: #94a3b8;
    cursor: pointer;
}

/* Thanh Tabs */
.modal-tabs-nav {
    display: flex;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    padding: 0 20px;
    gap: 6px;
}

.tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 11px 14px;
    font-size: 13px;
    font-weight: 500;
    color: #64748b;
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    transition: all 0.2s;
}

.tab-btn:hover {
    color: #1e293b;
}

.tab-btn.active {
    color: #2563eb;
    border-bottom-color: #2563eb;
    font-weight: 600;
    background: #ffffff;
}

.tab-count {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 10px;
    background: #e2e8f0;
    color: #475569;
}

.tab-count.alert {
    background: #fef2f2;
    color: #dc2626;
    font-weight: 700;
}

.modal-body {
    padding: 20px 24px;
    overflow-y: auto;
    flex: 1;
    min-height: 240px;
}

.post-content-view {
    font-size: 14.5px;
    line-height: 1.7;
    color: #334155;
    white-space: pre-line;
}

/* Timeline Lịch sử */
.timeline-wrapper {
    position: relative;
    padding-left: 20px;
    border-left: 2px solid #e2e8f0;
    margin-left: 10px;
}

.timeline-item {
    position: relative;
    margin-bottom: 20px;
}

.timeline-dot {
    position: absolute;
    left: -27px;
    top: 3px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #3b82f6;
    border: 2px solid #ffffff;
    box-shadow: 0 0 0 2px #bfdbfe;
}

.timeline-content {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    padding: 12px 16px;
    border-radius: 8px;
}

.timeline-header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
}

.timeline-action {
    font-size: 13.5px;
    color: #1e293b;
}

.timeline-time {
    font-size: 12px;
    color: #94a3b8;
}

.timeline-user {
    font-size: 12.5px;
    color: #475569;
}

.timeline-note {
    margin: 6px 0 0 0;
    font-size: 12.5px;
    color: #64748b;
    font-style: italic;
    background: #ffffff;
    padding: 6px 10px;
    border-radius: 4px;
    border: 1px dashed #cbd5e1;
}

/* Báo cáo Tab */
.reports-empty {
    text-align: center;
    padding: 40px 10px;
    color: #94a3b8;
    font-size: 13.5px;
}

.reports-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.report-item-card {
    background: #fffafa;
    border: 1px solid #fecaca;
    padding: 14px 16px;
    border-radius: 8px;
}

.report-item-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}

.report-badge-reason {
    font-size: 11.5px;
    font-weight: 600;
    color: #b91c1c;
    background: #fee2e2;
    padding: 2px 8px;
    border-radius: 4px;
}

.report-date {
    font-size: 12px;
    color: #94a3b8;
}

.report-desc {
    font-size: 13.5px;
    color: #334155;
    margin: 0 0 6px 0;
}

.reporter-info {
    font-size: 12px;
    color: #64748b;
}

.alert-summary {
    background: #fef2f2;
}

/* Form kiểm duyệt bài viết */
.hide-form {
    container-type: inline-size;
    display: grid;
    gap: 16px;
    margin-top: 20px;
    padding: 16px;
    background: #fff;
    border-radius: 12px;
    border: 1px solid #dbe4ee;
}

.hide-form-header {
    display: flex;
    align-items: flex-start;
    gap: 10px;
}

.hide-form-icon {
    display: grid;
    flex: 0 0 36px;
    height: 36px;
    place-items: center;
    border-radius: 9px;
    background: #fef2f2;
    color: #b91c1c;
}

.hide-form-header h3 {
    margin: 0 0 4px;
    color: #1e293b;
    font-size: 15px;
}

.hide-form-header p {
    margin: 0;
    color: #64748b;
    font-size: 12.5px;
    line-height: 1.45;
}

.hide-reason-field {
    padding: 0;
    margin: 0;
    min-width: 0;
    border: 0;
}

.hide-reason-field legend,
.hide-note-field label {
    margin-bottom: 7px;
    padding: 0;
    font-size: 13px;
    font-weight: 650;
    color: #334155;
}

.hide-reason-options {
    display: grid;
    gap: 6px;
}

@container (min-width: 460px) {
    .hide-reason-options {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

.hide-reason-option {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 40px;
    padding: 7px 10px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
    color: #334155;
    font-size: 13px;
    line-height: 1.35;
    cursor: pointer;
}

.hide-reason-option:hover {
    border-color: #cbd5e1;
}

.hide-reason-option.is-selected {
    border-color: #f5b4b4;
    background: #fff5f5;
    color: #881c1c;
}

.hide-reason-option input {
    flex: 0 0 16px;
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: #b91c1c;
}

.hide-note-field label {
    display: block;
}

.hide-note-field label span {
    color: #64748b;
    font-weight: 400;
}

.hide-note-field textarea {
    display: block;
    width: 100%;
    min-height: 58px;
    padding: 8px 10px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    color: #1e293b;
    background: #fff;
    font: inherit;
    font-size: 13px;
    resize: vertical;
}

.hide-note-field textarea[aria-invalid='true'] {
    border-color: #b91c1c;
}

.hide-form :is(input, textarea):focus-visible {
    outline: 2px solid #b91c1c;
    outline-offset: 2px;
}

.hide-form-error {
    margin: 6px 0 0;
    color: #b91c1c;
    font-size: 12.5px;
}

.hide-form-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid #e2e8f0;
}

.hide-form-actions .hide-form-error {
    flex-basis: 100%;
    margin: 0;
}

.hide-form-actions .action-btn {
    min-height: 36px;
    font-weight: 650;
}

.action-btn:disabled,
.modal-close:disabled,
.tab-btn:disabled {
    opacity: 0.62;
    cursor: default;
}

/* Modal Footer */
.modal-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 24px;
    background: #f8fafc;
    border-top: 1px solid #e2e8f0;
}

.footer-actions-group {
    display: flex;
    gap: 8px;
}

.action-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 7px 14px;
    font-size: 12.5px;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    border: 1px solid transparent;
}

.view-btn {
    color: #2563eb;
    background: #eff6ff;
    border-color: #dbeafe;
    text-decoration: none;
}

.delete-btn {
    color: #ffffff;
    background: #dc2626;
}

.cancel-btn {
    color: #64748b;
    background: #ffffff;
    border-color: #cbd5e1;
}

.approve-btn {
    color: #ffffff;
    background: #16a34a;
}

@media (max-width: 540px) {

    .modal-header,
    .modal-body,
    .modal-footer {
        padding-inline: 14px;
    }

    .preview-meta {
        flex-wrap: wrap;
        gap: 4px 8px;
    }

    .modal-tabs-nav {
        overflow-x: auto;
        padding-inline: 8px;
    }

    .tab-btn {
        flex: 0 0 auto;
        padding-inline: 8px;
        white-space: nowrap;
    }

    .hide-form {
        padding: 12px;
    }
}
</style>
