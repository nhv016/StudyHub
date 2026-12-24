<script setup>
import PostImageGallery from '../posts/PostImageGallery.vue'
import { computed, inject, nextTick, ref, watch } from 'vue'
import Icon from '../../../components/Icon.vue'
import PostLikeIcon from '../posts/PostLikeIcon.vue'
import { timeAgo } from '../../../utils/formatters.js'
import CommentInput from './CommentInput.vue'
import { initials, colorFor } from '../../../api/index.js'

const props = defineProps({
    comment: { type: Object, required: true },
    user: { type: Object, default: null },
    level: { type: Number, default: 0 }, // 0: gốc, 1: cấp 1, 2: cấp 2
    revealPath: Array,
    isPreview: { type: Boolean, default: false }, // Đang ở chế độ xem trước (tối đa 2 dòng)
})

const emit = defineEmits([
    'like',
    'edit',
    'delete',
    'report',
    'send-reply',
    'require-login',
])

const COMMENT_LIMIT = 180
const isBodyExpanded = ref(false)
const isRepliesOpen = ref(false)
watch(() => props.revealPath, (path) => {
    if (!path?.includes(props.comment._id)) return
    if (path.at(-1) === props.comment._id) isBodyExpanded.value = true
    else isRepliesOpen.value = true
}, { immediate: true })

// Trạng thái Sửa & Trả lời
const activeComposer = inject('activeCommentComposer', ref(null))
const editComposer = Symbol('edit-comment')
const replyComposer = Symbol('reply-comment')
const isEditing = computed(() => activeComposer.value === editComposer)
const isReplying = computed(() => activeComposer.value === replyComposer)
const editInput = ref(null)
const replyInput = ref(null)
const actionsOpen = ref(false)
const actionsTrigger = ref(null)
const editDraft = ref('')
const editMention = ref('')
const replyDraft = ref('')
const replyMention = ref('')
const heartBurst = ref(0)
const isStaffAuthor = computed(() => ['admin', 'moderator'].includes(props.comment.author?.role))

function handleLike() {
    heartBurst.value = props.user && !isLiked.value ? heartBurst.value + 1 : 0
    emit('like', props.comment)
}

const currentUserId = computed(() => props.user?.id || props.user?._id || props.user?.name || '')

// Nhận diện chuẩn xác bình luận của bản thân
const isMyComment = computed(() => {
    if (!currentUserId.value || !props.comment?.author) return false
    const author = props.comment.author
    const authorId = author._id || author.id
    if (authorId) return String(authorId) === String(currentUserId.value)
    return author.name === props.user?.name
})

const isLiked = computed(() => {
    if (!currentUserId.value) return false
    return Array.isArray(props.comment.likedBy) && props.comment.likedBy.includes(currentUserId.value)
})

function countReplies(replies = []) {
    return replies.reduce((count, reply) => count + 1 + countReplies(reply.replies), 0)
}

const hiddenReplyCount = computed(() => props.level === 0
    ? Math.max(0, countReplies(props.comment.replies) - 1)
    : 0)

const oldestReply = computed(() => (props.comment.replies ?? []).reduce(
    (oldest, reply) => !oldest || new Date(reply.createdAt) < new Date(oldest.createdAt) ? reply : oldest,
    null,
))

function cancelEdit() {
    if (isEditing.value) activeComposer.value = null
    editDraft.value = ''
}

function closeActions() {
    actionsOpen.value = false
    actionsTrigger.value?.focus({ preventScroll: true })
}

function openEdit() {
    editDraft.value = props.comment.body
    editMention.value = props.comment.mentionName || ''
    activeComposer.value = editComposer
    nextTick(() => { if (isEditing.value) editInput.value?.focus() })
}

function handleSaveEdit({ images, removedImageIds, finish }) {
    const input = editInput.value
    emit('edit', {
        comment: props.comment, body: editDraft.value.trim(), images, removedImageIds,
        removeMention: Boolean(props.comment.mentionName && !editMention.value),
        finish(success) {
            finish(success)
            if (success && editInput.value === input) cancelEdit()
        },
    })
}

function openReply() {
    if (!props.user) {
        emit('require-login', 'Đăng nhập để trả lời bình luận.')
        return
    }
    if (isReplying.value) {
        activeComposer.value = null
        return
    }
    replyDraft.value = ''
    replyMention.value = isMyComment.value ? '' : props.comment.author?.name || 'Sinh viên'
    isRepliesOpen.value = true
    activeComposer.value = replyComposer
    nextTick(() => { if (isReplying.value) replyInput.value?.focus() })
}

function cancelReply() {
    if (isReplying.value) activeComposer.value = null
    replyDraft.value = ''
}

function handleSendReply({ images, finish }) {
    const input = replyInput.value
    emit('send-reply', {
        parentComment: props.comment,
        body: replyDraft.value.trim(),
        mention: replyMention.value,
        images,
        finish(success) {
            finish(success)
            if (!success) return
            if (replyInput.value === input) cancelReply()
            isRepliesOpen.value = true
        },
        targetLevel: Math.min(2, props.level + 1),
    })
}
</script>

<template>
    <div class="comment-item-node" :class="`level-${level}`">
        <div class="comment-row" :data-comment-id="comment._id">
            <!-- 👉 AVATAR ĐỒNG BỘ: DÙNG HÀM INITIALS VÀ COLORFOR -->
            <span class="avatar" :class="[
                level === 0 ? 'avatar-small' : 'avatar-tiny',
                `avatar-${comment.author?.color || colorFor(comment.author?.name || '')}`
            ]">
                {{ initials(comment.author?.name || 'SV') }}
            </span>

            <!-- Cột nội dung bình luận -->
            <div class="comment-content-column">
                <!-- Nền xanh ngọc nếu là của mình (áp dụng cho CẢ câu xem trước lẫn xem tất cả) -->
                <div class="comment-bubble" :class="{ 'my-comment-bubble': isMyComment }">
                    <div class="comment-author-info">
                        <strong>
                            <span :class="{ 'own-author-name': isMyComment }">{{ comment.author?.name || 'Sinh viên'
                                }}</span>
                            <span v-if="isStaffAuthor" class="verified"
                                title="Quản trị viên hoặc điều hành viên">✓</span>
                        </strong>
                        <small><span class="comment-time-separator" aria-hidden="true">·</span>{{ comment.createdAt ?
                            timeAgo(comment.createdAt) : 'Gần đây' }}</small>
                    </div>

                    <!-- Nội dung bình luận -->
                    <div v-if="!isEditing">
                        <!-- Nếu ở chế độ xem trước: Cắt tối đa 2 dòng kèm '...' -->
                        <p class="comment-text" :class="{ 'line-clamp-2': isPreview }">
                            <template v-if="comment.mentionName"><span class="comment-mention">{{ comment.mentionName
                                    }}</span>{{ ' ' }}</template>
                            <template v-if="isPreview">
                                {{ comment.body }}
                            </template>
                            <template v-else>
                                {{ (!isBodyExpanded && comment.body?.length > COMMENT_LIMIT) ? comment.body.slice(0,
                                    COMMENT_LIMIT) + '...' : comment.body }}
                                <button v-if="comment.body?.length > COMMENT_LIMIT" type="button" class="read-more-btn"
                                    @click="isBodyExpanded = !isBodyExpanded">
                                    {{ isBodyExpanded ? 'Thu gọn' : 'Xem thêm' }}
                                </button>
                            </template>
                        </p>
                        <PostImageGallery v-if="comment.images?.length" compact
                            :image-urls="comment.images.map(({ url }) => url)" title="Ảnh bình luận" />


                        <!-- Thanh tương tác: Có đầy đủ Sửa/Xóa nếu là của mình, Báo cáo nếu là người khác -->
                        <div class="comment-actions-footer">
                            <button type="button" class="c-action-btn" :class="{ active: isLiked }"
                                :title="isLiked ? 'Bỏ thích bình luận' : 'Thích bình luận'" aria-label="Thích bình luận"
                                :aria-pressed="isLiked" @click="handleLike">
                                <PostLikeIcon :liked="isLiked" :count="heartBurst" :size="level === 0 ? 13 : 12" />
                                <span v-if="comment.likes > 0" class="like-count-num">{{ comment.likes }}</span>
                            </button>

                            <button type="button" class="c-action-btn" aria-label="Trả lời bình luận"
                                title="Trả lời bình luận" :aria-expanded="isReplying" @pointerdown.stop
                                @click="openReply()">
                                <Icon name="message" :size="level === 0 ? 13 : 12" />
                            </button>

                            <div class="comment-options"
                                @focusout="!$event.currentTarget.contains($event.relatedTarget) && (actionsOpen = false)"
                                @keydown.esc="actionsOpen && ($event.stopPropagation(), closeActions())">
                                <button ref="actionsTrigger" type="button" class="c-action-btn"
                                    aria-label="Tùy chọn bình luận" title="Tùy chọn bình luận"
                                    :aria-expanded="actionsOpen" @click="actionsOpen = !actionsOpen">
                                    <Icon name="ellipsis" :size="16" />
                                </button>
                                <div v-if="actionsOpen" class="comment-options-list">
                                    <template v-if="isMyComment">
                                        <button type="button" @click="closeActions(); openEdit()">
                                            <Icon name="edit" :size="15" /> Sửa
                                        </button>
                                        <button type="button" class="text-danger"
                                            @click="closeActions(); emit('delete', comment)">
                                            <Icon name="trash" :size="15" /> Xóa
                                        </button>
                                    </template>
                                    <button v-else type="button" @click="closeActions(); emit('report', comment)">
                                        <Icon name="flag" :size="15" /> Báo cáo
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Ô sửa tại chỗ -->
                    <div v-else class="inline-edit-wrapper">
                        <CommentInput ref="editInput" v-model="editDraft" allow-images :mention="editMention"
                            :existing-images="comment.images || []" placeholder="Chỉnh sửa bình luận..."
                            submit-text="Lưu" :user="user" :auto-close-on-outside="false"
                            @remove-mention="editMention = ''" @submit="handleSaveEdit" @cancel="cancelEdit" />
                    </div>
                </div>

                <!-- Ô trả lời thẳng hàng cùng cột -->
                <div v-if="isReplying" class="inline-reply-wrapper">
                    <CommentInput ref="replyInput" v-model="replyDraft" allow-images placeholder="Viết câu trả lời..."
                        submit-text="Trả lời" :user="user" :mention="replyMention" @remove-mention="replyMention = ''"
                        @submit="handleSendReply" @cancel="cancelReply" />
                </div>
            </div>
        </div>

        <!-- 👉 PHẦN CÁC CÂU TRẢ LỜI CON -->
        <div v-if="!isPreview && comment.replies && comment.replies.length" class="replies-nested-thread"
            :class="`thread-level-${level + 1}`">
            <template v-if="!isRepliesOpen && hiddenReplyCount > 0">
                <CommentItem :comment="oldestReply" :user="user" :level="Math.min(2, level + 1)" :is-preview="true"
                    @like="emit('like', $event)" @edit="emit('edit', $event)" @delete="emit('delete', $event)"
                    @report="emit('report', $event)" @send-reply="emit('send-reply', $event)"
                    @require-login="emit('require-login', $event)" />

                <button type="button" class="toggle-replies-btn" aria-expanded="false" @click="isRepliesOpen = true">
                    <span class="chevron-rotate-wrap">
                        <Icon name="chevron" :size="12" />
                    </span>
                    <span>Xem thêm {{ hiddenReplyCount }} câu trả lời</span>
                </button>
            </template>

            <template v-else>
                <CommentItem v-for="sub in comment.replies" :key="sub._id" :comment="sub" :user="user"
                    :level="Math.min(2, level + 1)" :reveal-path="revealPath" @like="emit('like', $event)"
                    @edit="emit('edit', $event)" @delete="emit('delete', $event)" @report="emit('report', $event)"
                    @send-reply="emit('send-reply', $event)" @require-login="emit('require-login', $event)" />

                <button v-if="hiddenReplyCount > 0" type="button" class="toggle-replies-btn" aria-expanded="true"
                    @click="isRepliesOpen = false">
                    <span class="chevron-rotate-wrap is-expanded">
                        <Icon name="chevron" :size="12" />
                    </span>
                    <span>Thu gọn các câu trả lời</span>
                </button>
            </template>
        </div>
    </div>
</template>

<style scoped>
/* 👉 ĐỔI THÀNH (BỎ HẲN border-radius: 50% ĐỂ NÓ DÙNG DẠNG VUÔNG BO GÓC NHƯ CÁC AVATAR KHÁC): */
.avatar,
.avatar-small {
    flex-shrink: 0;
}

.avatar-tiny {
    width: 28px !important;
    height: 28px !important;
    font-size: 10.5px !important;
    border-radius: 8px !important;
    /* Bo góc nhẹ theo tỉ lệ nhỏ */
    flex-shrink: 0;
}

.comment-item-node {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.comment-row {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    min-width: 0;
}

.comment-content-column {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.comment-bubble {
    --comment-bubble-padding-block: 10px;
    width: 100%;
    min-width: 0;
    background: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 12px;
    padding: var(--comment-bubble-padding-block) 14px;
    box-sizing: border-box;
}

/* Nền xanh nhạt dịu mắt cho bình luận của chính mình */
.comment-bubble.my-comment-bubble {
    background: #f0fdf4 !important;
    border-color: #bbf7d0 !important;
}

.comment-author-info {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 2px 8px;
    margin-bottom: 4px;
}

.comment-bubble:has(> .inline-edit-wrapper)>.comment-author-info {
    margin-bottom: var(--comment-bubble-padding-block);
}

.comment-author-info strong {
    font-size: 13.5px;
    color: #1e293b;
}

.comment-author-info .verified {
    margin-inline-start: 5px;
}

.comment-author-info small {
    font-size: 11.5px;
    color: #94a3b8;
}

.comment-time-separator {
    margin-inline-end: 4px;
    color: #64748b;
    font-weight: 700;
}

.comment-text {
    margin: 0;
    font-size: 14px;
    color: #334155;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word !important;
    overflow-wrap: anywhere !important;
}

/* Cắt 2 dòng cho câu xem trước */
.comment-mention {
    color: #2563eb;
    font-weight: 600;
}

.line-clamp-2 {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
}

.read-more-btn {
    background: transparent;
    border: none;
    color: var(--primary, #10b981);
    font-size: inherit;
    font-weight: 600;
    cursor: pointer;
    padding: 0;
    margin-left: 6px;
    display: inline;
}

.read-more-btn:hover {
    text-decoration: underline;
}

/* Thanh nút tương tác */
.comment-actions-footer {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 8px;
    padding-top: 4px;
}

.c-action-btn {
    background: transparent;
    border: none;
    font-size: 12.5px;
    font-weight: 500;
    color: #64748b;
    cursor: pointer;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 20px;
    line-height: 1;
    vertical-align: middle;
    transition: color 0.15s ease;
}

.like-count-num {
    font-weight: 700;
}

.c-action-btn:hover {
    color: var(--primary, #10b981);
}

.c-action-btn.active {
    color: #dc3458;
}

.comment-options {
    position: relative;
}

.comment-options-list {
    position: absolute;
    bottom: calc(100% + 2px);
    inset-inline-start: 0;
    z-index: 12;
    min-width: max-content;
    padding: 4px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #fff;
    box-shadow: 0 6px 18px #0f172a1a;
}

.comment-options-list button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 7px 10px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: #334155;
    font-size: 13px;
    cursor: pointer;
}

.comment-options-list button:hover {
    background: #f1f5f9;
}

.comment-options-list .text-danger {
    color: #dc2626;
}

.inline-edit-wrapper,
.inline-reply-wrapper {
    width: 100%;
}

/* Các cấp lồng nhau */
.replies-nested-thread {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 10px;
}

.thread-level-1 {
    margin-left: 40px;
    padding-left: 16px;
    border-left: 1px solid #f1f5f9;
}

.thread-level-2 {
    margin-left: 40px;
    padding-left: 14px;
    border-left: 1px solid #f1f5f9;
}

.avatar-tiny {
    width: 28px !important;
    height: 28px !important;
    font-size: 10.5px !important;
}

.toggle-replies-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: transparent;
    border: none;
    color: var(--primary, #10b981);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    padding: 4px 0;
    margin-top: 4px;
    width: fit-content;
}

.toggle-replies-btn:is(:hover, :focus-visible)>span:last-child {
    text-decoration: underline;
    text-decoration-color: currentColor;
    text-underline-offset: 3px;
}

.chevron-rotate-wrap :deep(svg) {
    stroke-width: 2.6;
}

.chevron-rotate-wrap {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.2s ease;
    transform: rotate(90deg);
}

.chevron-rotate-wrap.is-expanded {
    transform: rotate(-90deg);
}
</style>
