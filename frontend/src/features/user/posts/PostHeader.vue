<script setup>
import SearchHighlight from '../../../components/SearchHighlight.vue'
import { computed, ref } from 'vue'
import Icon from '../../../components/Icon.vue'
import { colorFor, initials } from '../../../api/index.js'

const props = defineProps({
    searchQuery: String,
    post: { type: Object, required: true },
    user: { type: Object, default: null },
    detail: Boolean,
    snapshot: Boolean,
})
const emit = defineEmits(['delete', 'report', 'edit', 'history', 'toast'])

const menuOpen = ref(false)
const isMyPost = computed(() => {
    if (!props.user) return false
    const uid = props.user.id || props.user._id
    if (uid && props.post.authorId) return String(props.post.authorId) === String(uid)
    return props.post.isMine || props.post.author === props.user.name
})
const canEdit = computed(() => isMyPost.value && !(props.post.type === 'Tài liệu'
    && ['pending', 'published'].includes(props.post.status)))
const isStaffAuthor = computed(() => ['admin', 'moderator'].includes(props.post.authorRole))
const hasCategory = computed(() => {
    const { type, category } = props.post
    return Boolean(category) && !(type === 'Thảo luận' && ['Chung', 'Tất cả'].includes(category))
})
const postType = computed(() => {
    if (props.post.type === 'Tài liệu') return { className: 'type-doc', icon: 'book' }
    if (props.post.type === 'Hỏi đáp') return { className: 'type-qa', icon: 'question' }
    return { className: 'type-talk', icon: 'chat' }
})

async function copyLink() {
    menuOpen.value = false
    const url = new URL(window.location.href)
    url.searchParams.set('post', props.post.id)
    try {
        await navigator.clipboard.writeText(url.href)
        emit('toast', 'Đã sao chép liên kết bài viết!')
    } catch {
        emit('toast', 'Không thể sao chép liên kết bài viết.')
    }
}

function handlePostAction(action) {
    menuOpen.value = false
    emit(action, props.post)
}
</script>

<template>
    <header class="post-header" :class="{ 'is-detail': detail }">
        <div class="post-author">
            <span class="avatar" :class="`avatar-${post.color || colorFor(post.author || '')}`">
                {{ post.initials || initials(post.author || 'SV') }}
            </span>
            <div>
                <strong class="post-author-name">
                    <span :class="{ 'own-author-name': isMyPost }">
                        <SearchHighlight :text="post.author" :query="searchQuery" />
                    </span>
                    <span v-if="isStaffAuthor" class="verified">✓</span>
                </strong>
                <small class="post-author-meta">{{ post.role || 'Sinh viên CTU' }}<template v-if="!snapshot"> · {{
                    post.time || 'Gần đây' }}</template></small>
            </div>
        </div>

        <div class="post-labels">
            <span v-if="post.isPinned && post.status === 'published'" class="tag-chip post-pinned">
                <Icon name="pin" :size="detail ? 15 : 12" />
                <SearchHighlight text="Đã ghim" :query="searchQuery" />
            </span>
            <span v-if="post.status === 'pending'" class="tag-chip pending-badge-tag">
                <Icon name="history" :size="detail ? 15 : 12" /> Đang chờ duyệt
            </span>
            <span class="tag-chip post-type" :class="postType.className">
                <Icon :name="postType.icon" :size="detail ? 15 : 12" />
                <SearchHighlight :text="post.type" :query="searchQuery" />
            </span>
            <span v-if="post.type === 'Hỏi đáp' && post.isAcademic" class="tag-chip post-academic">
                <Icon name="book" :size="detail ? 15 : 12" /> Học thuật
            </span>
            <span v-if="hasCategory" class="tag-chip post-category">
                <SearchHighlight :text="post.category" :query="searchQuery" />
            </span>
            <span v-if="post.type === 'Tài liệu' && post.documentType" class="tag-chip post-category">
                <SearchHighlight :text="post.documentType" :query="searchQuery" />
            </span>
            <span v-if="post.type === 'Tài liệu' && post.academicYear" class="tag-chip post-category">
                <SearchHighlight :text="post.academicYear" :query="searchQuery" />
            </span>
            <template v-if="post.type === 'Thảo luận'">
                <span v-for="tag in post.tags" :key="tag" class="tag-chip post-course-tag">
                    <SearchHighlight :text="`#${tag}`" :query="searchQuery" />
                </span>
            </template>
            <template v-else>
                <span v-for="label in post.courseLabels || post.courseCodes" :key="label"
                    class="tag-chip post-course-tag" :title="label"><span class="course-tag-label">
                        <SearchHighlight :text="label" :query="searchQuery" />
                    </span></span>
            </template>
        </div>

        <div v-if="!snapshot" class="post-more-wrapper" @keydown.esc="menuOpen = false">
            <button type="button" class="post-menu-toggle" aria-label="Tùy chọn bài viết" :aria-expanded="menuOpen"
                @click.stop="menuOpen = !menuOpen">···</button>
            <div v-if="menuOpen" class="post-options-dropdown" @click.stop>
                <button type="button" class="post-opt-item" @click="copyLink">
                    <Icon name="arrow" :size="14" />
                    <span>Sao chép liên kết</span>
                </button>
                <button v-if="canEdit" type="button" class="post-opt-item" @click="handlePostAction('edit')">
                    <Icon name="edit" :size="14" />
                    <span>Sửa bài viết</span>
                </button>
                <button type="button" class="post-opt-item" @click="handlePostAction('history')">
                    <Icon name="history" :size="14" />
                    <span>Lịch sử chỉnh sửa</span>
                </button>
                <button v-if="post.status !== 'pending'" type="button" class="post-opt-item text-warning"
                    @click="handlePostAction('report')">
                    <Icon name="flag" :size="14" />
                    <span>Báo cáo bài viết</span>
                </button>
                <button v-if="isMyPost" type="button" class="post-opt-item text-danger"
                    @click="handlePostAction('delete')">
                    <Icon name="close" :size="14" />
                    <span>Xóa bài viết</span>
                </button>
            </div>
            <div v-if="menuOpen" class="post-options-backdrop" @click.stop="menuOpen = false"></div>
        </div>
    </header>
</template>

<style scoped>
.tag-chip.post-academic {
    background: #e0f2fe;
    color: #075985;
}

.post-header {
    --author-name-size: 13px;
    --author-meta-size: 11px;
    --author-gap: 10px;
    display: grid;
    grid-template-columns: fit-content(45%) minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
}

.post-header.is-detail {
    --author-name-size: 16px;
    --author-meta-size: 14px;
    --author-gap: 14px;
    gap: 12px;
    margin-bottom: .85rem;
    padding-bottom: .85rem;
}

.post-author {
    display: flex;
    align-items: center;
    gap: var(--author-gap);
    min-width: 0;
    overflow-wrap: anywhere;
}

.post-author .avatar {
    flex-shrink: 0;
}

.is-detail .post-author .avatar {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    font-size: 16.5px;
    font-weight: 700;
}

.post-author-name {
    color: #0f172a;
    font-size: var(--author-name-size);
}

.post-author-name .verified {
    margin-inline-start: 5px;
}

.post-author-meta {
    display: block;
    margin-top: 3px;
    color: #64748b;
    font-size: var(--author-meta-size);
}

.post-labels {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
    min-width: 0;
}

.post-labels .tag-chip {
    max-width: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
}

.is-detail .post-labels .tag-chip {
    gap: 5px !important;
    height: auto !important;
    min-height: 30px;
    padding: 4px 10px !important;
    border-radius: 8px !important;
    font-size: 14px !important;
    line-height: 1.2 !important;
    white-space: normal !important;
    overflow-wrap: anywhere;
}

.post-labels .tag-chip svg {
    flex-shrink: 0;
}

.course-tag-label {
    min-width: 0;
    max-width: 24ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.post-labels .post-pinned {
    background: #f3e8ff;
    border: 1px solid #e9d5ff;
    color: #7e22ce;
}

.post-more-wrapper {
    position: relative;
    align-self: start;
    display: inline-flex;
    align-items: center;
}

.post-menu-toggle {
    display: grid;
    place-items: center;
    min-width: 28px;
    min-height: 28px;
    background: transparent;
    border: none;
    font-size: 18px;
    color: #64748b;
    cursor: pointer;
    padding: 2px 8px;
    border-radius: 6px;
    line-height: 1;
    transition: all 0.15s ease;
}

.post-header.is-detail .post-menu-toggle {
    min-width: 34px;
    min-height: 34px;
    font-size: 22px;
}

.post-menu-toggle:hover {
    background: #f1f5f9;
    color: #1e293b;
}

.post-options-dropdown {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    width: 175px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 5px;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12);
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.post-opt-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border: none;
    background: transparent;
    color: #334155;
    font-size: 13px;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    text-align: left;
    transition: all 0.15s ease;
}

.post-opt-item:hover {
    background: #f8fafc;
    color: #0f172a;
}

.post-opt-item.text-danger {
    color: #ef4444;
}

.post-opt-item.text-danger:hover {
    background: #fef2f2;
}

.post-opt-item.text-warning {
    color: #d97706;
}

.post-opt-item.text-warning:hover {
    background: #fffbeb;
}

.post-options-backdrop {
    position: fixed;
    inset: 0;
    z-index: 99;
}

@media (max-width: 650px) {
    .post-header {
        --author-name-size: 12px;
        grid-template-columns: minmax(0, 1fr) auto;
    }

    .post-more-wrapper {
        grid-area: 1 / 2;
    }

    .post-labels {
        grid-column: 1 / -1;
    }
}
</style>
