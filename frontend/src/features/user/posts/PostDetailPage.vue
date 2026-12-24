<!-- src/features/user/posts/PostDetailPage.vue -->
<script setup>
import { computed, nextTick, onMounted, provide, ref, watch } from 'vue'
import Icon from '../../../components/Icon.vue'
import BackNavButton from '../BackNavButton.vue'
import SortDropdown from '../SortDropdown.vue'
import PostHeader from './PostHeader.vue'
import PostActions from './PostActions.vue'
import PostAttachment from './PostAttachment.vue'
import PostContent from './PostContent.vue'
import PostImageGallery from './PostImageGallery.vue'
import CommentInput from '../comments/CommentInput.vue'
import CommentItem from '../comments/CommentItem.vue'
import {
    createComment,
    deleteComment,
    loadComments,
    toggleCommentLike,
    updateComment,
    initials,
    colorFor,
} from '../../../api/index.js'

const props = defineProps({
    searchQuery: String,
    targetCommentId: String,
    backLabel: { type: String, default: 'Quay lại bảng tin' },
    post: { type: Object, required: true },
    user: { type: Object, default: null },
    apiAvailable: { type: Boolean, default: false },
    liked: { type: Array, default: () => [] },
    saved: { type: Array, default: () => [] },
})

const emit = defineEmits([
    'back',
    'like',
    'save',
    'require-login',
    'toast',
    'update-comments',
    'delete-post',
    'report-post',
    'edit-post',
    'post-history',
    'report-comment',
])

const commentInput = ref(null)
const activeCommentComposer = ref(null)
const mainCommentComposer = Symbol('main-comment')
provide('activeCommentComposer', activeCommentComposer)

function closeMainComment() {
    if (activeCommentComposer.value === mainCommentComposer) activeCommentComposer.value = null
}

function focusCommentInput() {
    if (!props.user) {
        emit('require-login', 'Đăng nhập để tham gia bình luận.')
        return
    }
    commentInput.value?.focus()
}

const imageUrls = computed(() => {
    const { imageUrls, isImage, documentUrl } = props.post
    if (imageUrls?.length) return imageUrls
    return isImage && documentUrl ? [documentUrl] : []
})

const comments = ref([])
const mainCommentDraft = ref('')
const loadingComments = ref(false)
const submittingComment = ref(false)
const commentSort = ref('newest')
const commentSortOptions = {
    newest: 'Mới nhất',
    oldest: 'Cũ nhất',
    popular: 'Nhiều lượt thích nhất',
}

// Xem thêm / Thu gọn nội dung bài viết

const currentUserId = computed(() => props.user?.id || props.user?._id || props.user?.name || '')

const sortedComments = computed(() => {
    const list = [...comments.value]
    if (commentSort.value === 'oldest') {
        return list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    }
    return list.sort((a, b) => {
        const likeDifference = commentSort.value === 'popular' ? (b.likes || 0) - (a.likes || 0) : 0
        return likeDifference || new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    })
})

// 1. Dựng cây bình luận lồng nhau
function buildCommentTree(rawList) {
    const map = {}
    const roots = []

    rawList.forEach((c) => {
        map[c._id] = {
            ...c,
            likes: c.likedBy?.length || c.likes || 0,
            likedBy: c.likedBy || [],
            replies: [],
        }
    })

    rawList.forEach((c) => {
        const parentId = typeof c.parent === 'object' && c.parent !== null ? c.parent._id : c.parent
        if (parentId && map[parentId]) {
            map[parentId].replies.push(map[c._id])
        } else if (!parentId) {
            roots.push(map[c._id])
        }
    })

    return roots
}

const detailContainer = ref(null)

function findCommentPath(list, targetId) {
    for (const comment of list) {
        if (comment._id === targetId) return [comment._id]
        const childPath = findCommentPath(comment.replies ?? [], targetId)
        if (childPath.length) return [comment._id, ...childPath]
    }
    return []
}

const commentPath = computed(() =>
    props.targetCommentId ? findCommentPath(comments.value, props.targetCommentId) : []
)

watch([() => props.targetCommentId, loadingComments], async ([targetId, loading], _, onCleanup) => {
    if (!targetId || loading || !commentPath.value.length) return
    let cancelled = false
    onCleanup(() => { cancelled = true })
    await nextTick()
    if (cancelled) return
    const row = detailContainer.value?.querySelector(`[data-comment-id="${CSS.escape(targetId)}"]`)
    row?.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
}, { flush: 'post' })

// 2. Tải danh sách bình luận từ server
async function fetchComments() {
    if (!props.apiAvailable || !props.post?.apiType) return

    loadingComments.value = true
    try {
        const res = await loadComments(props.post.id)
        comments.value = buildCommentTree(res)
    } catch (error) {
        emit('toast', error.message || 'Không thể tải bình luận')
    } finally {
        loadingComments.value = false
    }
}

// 3. Trả lời bình luận con
async function handleSendReply({ parentComment, body, mention, images = [], finish }) {
    if (!body.trim() && !images.length) return finish?.(false)
    if (!props.user) {
        finish?.(false)
        emit('require-login', 'Đăng nhập để trả lời bình luận.')
        return
    }

    try {
        let savedReply = null
        if (props.apiAvailable && props.post?.apiType) {
            savedReply = await createComment(props.post.id, body, parentComment._id, Boolean(mention), images)
        } else {
            savedReply = {
                _id: 'reply_' + Date.now(),
                mentionName: mention || undefined,
                author: {
                    name: props.user.name || 'Bạn',
                    role: props.user.role,
                    initials: (props.user.name || 'SV').slice(0, 2).toUpperCase(),
                    color: 'purple',
                },
                createdAt: new Date().toISOString(),
                body,
                images: images.map(file => ({ url: URL.createObjectURL(file) })),
                likes: 0,
                likedBy: [],
                replies: [],
            }
        }

        if (!Array.isArray(parentComment.replies)) {
            parentComment.replies = []
        }
        parentComment.replies.push({
            ...savedReply,
            likes: savedReply.likes || 0,
            likedBy: savedReply.likedBy || [],
            replies: savedReply.replies || [],
        })

        props.post.comments = (props.post.comments || 0) + 1
        emit('update-comments', { postId: props.post.id, count: props.post.comments })
        finish?.(true)
        emit('toast', 'Đã trả lời bình luận!')
    } catch (error) {
        finish?.(false)
        emit('toast', error.message || 'Lỗi khi lưu câu trả lời vào CSDL')
    }
}

// 4. Đăng bình luận gốc
async function handleSendMainComment({ images = [], finish } = {}) {
    const content = mainCommentDraft.value.trim()
    if (!content && !images.length) return finish?.(false)
    if (!props.user) {
        finish?.(false)
        emit('require-login', 'Đăng nhập để tham gia bình luận.')
        return
    }

    submittingComment.value = true
    try {
        if (props.apiAvailable && props.post.apiType) {
            const newComment = await createComment(props.post.id, content, null, false, images)
            comments.value.unshift({ ...newComment, likes: 0, likedBy: [], replies: [] })
        } else {
            comments.value.unshift({
                _id: 'c_' + Date.now(),
                author: { name: props.user.name || 'Bạn', role: props.user.role, initials: 'SV', color: 'purple' },
                createdAt: new Date().toISOString(),
                body: content,
                images: images.map(file => ({ url: URL.createObjectURL(file) })),
                likes: 0,
                likedBy: [],
                replies: [],
            })
        }
        mainCommentDraft.value = ''
        finish?.(true)
        props.post.comments = (props.post.comments || 0) + 1
        emit('update-comments', { postId: props.post.id, count: props.post.comments })
        emit('toast', 'Đã đăng bình luận!')
    } catch (error) {
        finish?.(false)
        emit('toast', error.message || 'Lỗi khi gửi bình luận')
    } finally {
        submittingComment.value = false
    }
}

// 5. Thả tim bình luận
async function handleLikeItem(item) {
    if (!props.user) {
        emit('require-login', 'Đăng nhập để thả tim.')
        return
    }

    const uid = currentUserId.value
    if (!Array.isArray(item.likedBy)) item.likedBy = []
    const wasLiked = item.likedBy.includes(uid)

    if (wasLiked) {
        item.likedBy = item.likedBy.filter((id) => id !== uid)
        item.likes = Math.max(0, (item.likes || 1) - 1)
    } else {
        item.likedBy.push(uid)
        item.likes = (item.likes || 0) + 1
    }

    if (props.apiAvailable && item._id && !item._id.startsWith('c_') && !item._id.startsWith('reply_')) {
        try {
            const res = await toggleCommentLike(item._id)
            item.likes = res.likes
            if (res.liked) {
                if (!item.likedBy.includes(uid)) item.likedBy.push(uid)
            } else {
                item.likedBy = item.likedBy.filter((id) => id !== uid)
            }
        } catch (error) {
            if (wasLiked) {
                item.likedBy.push(uid)
                item.likes = (item.likes || 0) + 1
            } else {
                item.likedBy = item.likedBy.filter((id) => id !== uid)
                item.likes = Math.max(0, (item.likes || 1) - 1)
            }
            emit('toast', error.message || 'Lỗi khi lưu lượt thích.')
        }
    }
}

// 6. Chỉnh sửa bình luận
async function handleEditComment({ comment, body, images, removedImageIds, removeMention, finish }) {

    try {
        if (props.apiAvailable && comment._id && !comment._id.startsWith('c_') && !comment._id.startsWith('reply_')) {
            const updated = await updateComment(comment._id, body, images[0], removedImageIds, removeMention)
            comment.body = updated.body
            comment.images = updated.images ?? []
            comment.mentionName = updated.mentionName
        } else {
            comment.body = body
            if (removeMention) comment.mentionName = undefined
            comment.images = images.length
                ? images.map(file => ({ url: URL.createObjectURL(file), publicId: crypto.randomUUID() }))
                : (comment.images ?? []).filter(image => !removedImageIds.includes(image.publicId))
        }
        finish(true)
        emit('toast', 'Đã cập nhật bình luận!')
    } catch (error) {
        finish(false)
        emit('toast', error.message || 'Lỗi khi cập nhật bình luận')
    }
}

// 7. Xóa bình luận
async function handleDeleteComment(targetComment) {
    if (!confirm('Bạn có chắc chắn muốn xóa bình luận này?')) return

    try {
        if (props.apiAvailable && targetComment._id && !targetComment._id.startsWith('c_') && !targetComment._id.startsWith('reply_')) {
            await deleteComment(targetComment._id)
        }

        function removeRecursive(list) {
            for (let i = 0; i < list.length; i++) {
                if (list[i]._id === targetComment._id) {
                    list.splice(i, 1)
                    return true
                }
                if (list[i].replies && removeRecursive(list[i].replies)) return true
            }
            return false
        }

        removeRecursive(comments.value)
        props.post.comments = Math.max(0, (props.post.comments || 1) - 1)
        emit('update-comments', { postId: props.post.id, count: props.post.comments })
        emit('toast', 'Đã xóa bình luận.')
    } catch (error) {
        emit('toast', error.message || 'Lỗi khi xóa bình luận')
    }
}

onMounted(() => {
    fetchComments()
})
</script>

<template>
    <div ref="detailContainer" class="post-detail-container">
        <BackNavButton :label="backLabel" @click="emit('back')" />

        <article class="post-card detail-card-unified">
            <PostHeader :key="post.id" :post="post" :user="user" :search-query="searchQuery" detail
                @delete="emit('delete-post', $event)" @report="emit('report-post', $event)"
                @edit="emit('edit-post', $event)" @history="emit('post-history', $event)"
                @toast="emit('toast', $event)" />

            <!-- 2. NỘI DUNG BÀI VIẾT -->
            <PostContent :key="post.id" :title="post.title" :body="post.body" :search-query="searchQuery" detail />

            <!-- 3A. HÌNH ẢNH ĐÍNH KÈM -->
            <PostImageGallery v-if="imageUrls.length" :key="post.id" :image-urls="imageUrls" :title="post.title"
                detail />

            <!-- 3B. TỆP ĐÍNH KÈM TÀI LIỆU -->
            <PostAttachment v-else-if="post.file || post.attachments?.length" :post="post" detail
                @toast="emit('toast', $event)" />

            <PostActions :search-query="searchQuery" :key="post.id" :post="post" :liked="liked" :saved="saved"
                :comment-count="post.comments || comments.length" detail @like="emit('like', $event)"
                @comment="focusCommentInput" @save="emit('save', $event)" />

            <!-- 5. KHUNG NHẬP BÌNH LUẬN (CHỈ HIỆN KHI BÀI ĐÃ DUYỆT) -->
            <div v-if="post.status !== 'pending'" class="comment-box-wrapper">
                <div class="comment-box-row">
                    <span class="avatar avatar-small" :class="`avatar-${colorFor(user?.name || '')}`">
                        {{ initials(user?.name || 'SV') }}
                    </span>
                    <CommentInput allow-images ref="commentInput" v-model="mainCommentDraft"
                        :collapsed="activeCommentComposer !== mainCommentComposer"
                        @activate="activeCommentComposer = mainCommentComposer" @cancel="closeMainComment"
                        placeholder="Thêm bình luận..." submit-text="Gửi" :user="user" :submitting="submittingComment"
                        @submit="handleSendMainComment" />
                </div>
            </div>

            <!-- 6. DANH SÁCH BÌNH LUẬN LỒNG NHAU -->
            <section v-if="post.status !== 'pending'" class="comments-section-inline">
                <div class="comments-header">
                    <h3>Bình luận</h3>
                    <div class="comment-filter-box">
                        <span>Sắp xếp:</span>
                        <SortDropdown v-model="commentSort" :options="commentSortOptions" />
                    </div>
                </div>

                <div v-if="loadingComments" class="comment-loading">Đang tải bình luận…</div>

                <div v-else class="comments-stream">
                    <div v-for="c in sortedComments" :key="c._id" class="comment-thread-block">
                        <CommentItem :comment="c" :user="user" :level="0" :reveal-path="commentPath"
                            @like="handleLikeItem" @edit="handleEditComment" @delete="handleDeleteComment"
                            @report="emit('report-comment', $event)" @send-reply="handleSendReply"
                            @require-login="emit('require-login', $event)" />
                    </div>

                    <div v-if="!comments.length" class="empty-comments">
                        <span>💬</span>
                        <p>Chưa có bình luận nào. Hãy là người đầu tiên tham gia thảo luận!</p>
                    </div>
                </div>
            </section>
        </article>
    </div>
</template>

<style scoped>
.post-detail-container {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    min-width: 0;
    width: 100%;
}

@media (min-width: 651px) {
    .detail-card-unified {
        grid-area: 1 / 1;
    }
}

.detail-card-unified {
    padding: 1.5rem !important;
    border-radius: 16px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    min-width: 0;
}

/* KHUNG NHẬP BÌNH LUẬN */
.comment-box-wrapper {
    background: #f8fafc;
    margin: 1.25rem -1.5rem 1.5rem -1.5rem;
    padding: 14px 1.5rem;
    border-top: 1px solid #f1f5f9;
    border-bottom: 1px solid #f1f5f9;
}

.comment-box-row {
    display: flex;
    gap: 12px;
    align-items: flex-start;
}

/* DANH SÁCH BÌNH LUẬN */
.comments-section-inline {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.comments-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.25rem;
}

.comments-header h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: #1e293b;
}

.comment-filter-box {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: #64748b;
}

.comments-stream {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    min-width: 0;
}

.comment-thread-block {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid #f1f5f9;
}

.comment-thread-block:last-child {
    border-bottom: none;
    padding-bottom: 0;
}

.empty-comments {
    text-align: center;
    padding: 2rem 0;
    color: #94a3b8;
}

.empty-comments span {
    font-size: 26px;
    display: block;
    margin-bottom: 6px;
}

.comment-loading {
    text-align: center;
    padding: 1.5rem;
    color: #64748b;
    font-size: 14px;
}
</style>
