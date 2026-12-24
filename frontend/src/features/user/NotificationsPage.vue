<script setup>
import { computed, ref } from 'vue'
import Icon from '../../components/Icon.vue'
import BackNavButton from './BackNavButton.vue'
import { colorFor, initials, timeAgo } from '../../api/index.js'

const props = defineProps({
    signedIn: Boolean,
    available: Boolean,
    items: { type: Array, default: () => [] },
    loading: Boolean,
    failed: Boolean,
    marking: Boolean,
})
const emit = defineEmits(['login', 'retry', 'mark-read', 'open-notification', 'back'])
const unreadOnly = ref(false)
const unreadCount = computed(() => props.items.filter((item) => item.unread).length)
const notificationActions = {
    announcement: ' đã đăng thông báo ',
    approved: ' đã duyệt bài viết ',
    hidden: ' đã ẩn bài viết ',
    like: ' đã thích bài viết ',
}
function notificationTarget(item) {
    const query = { post: item.postId }
    if (item.type === 'comment') query.comment = item._id
    return { name: 'notifications', query }
}

const visibleItems = computed(() => unreadOnly.value ? props.items.filter((item) => item.unread) : props.items)
</script>

<template>
    <div class="notifications-layout">
        <BackNavButton @click="emit('back')" />
        <section class="notification-page" aria-labelledby="notification-heading">
            <header class="notification-header">
                <div class="heading-icon">
                    <Icon name="bell" :size="24" />
                </div>
                <div>
                    <h1 id="notification-heading">Thông báo</h1>
                    <p>Tương tác và cập nhật về bài viết của bạn</p>
                </div>
                <button v-if="unreadCount" type="button" class="mark-read" :disabled="marking"
                    @click="emit('mark-read')">Đánh dấu tất cả đã đọc</button>
            </header>

            <div v-if="signedIn" class="notification-filters" role="group" aria-label="Lọc thông báo">
                <button type="button" :aria-pressed="!unreadOnly" @click="unreadOnly = false">Tất cả</button>
                <button type="button" :aria-pressed="unreadOnly" @click="unreadOnly = true">
                    Chưa đọc <span v-if="unreadCount">{{ unreadCount }}</span>
                </button>
            </div>

            <div v-if="!signedIn" class="notification-state">
                <p>Đăng nhập để xem thông báo của bạn.</p>
                <button type="button" class="mark-read" @click="emit('login')">Đăng nhập</button>
            </div>
            <p v-else-if="loading && !items.length" class="notification-state" role="status">Đang tải thông báo…</p>
            <div v-else-if="failed || !available" class="notification-state" role="status">
                <p>Chưa tải được thông báo.</p>
                <button v-if="available" type="button" class="mark-read" @click="emit('retry')">Thử lại</button>
            </div>
            <p v-else-if="!visibleItems.length" class="notification-state" role="status">
                {{ unreadOnly ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo nào.' }}
            </p>

            <ul v-else class="notification-list">
                <li v-for="item in visibleItems" :key="`${item.type}:${item._id}`">
                    <RouterLink class="notification-row" :class="{ unread: item.unread }" :to="notificationTarget(item)"
                        @click="emit('open-notification', item)">
                        <span class="avatar notification-avatar" :class="`avatar-${colorFor(item.author || '')}`"
                            aria-hidden="true">
                            {{ initials(item.author || 'StudyHub') }}
                        </span>
                        <span class="notification-copy">
                            <span><strong>{{ item.author || 'Một người dùng' }}</strong>
                                {{ notificationActions[item.type] || (item.isReply ? ' đã trả lời bình luận của bạn trong ' : ' đã bình luận bài viết ') }}
                                <strong>{{ item.title }}</strong>
                            </span>
                            <small v-if="item.excerpt" class="notification-excerpt">{{ item.excerpt }}</small>
                            <time :datetime="item.createdAt">{{ timeAgo(item.createdAt) }}</time>
                        </span>
                        <span v-if="item.unread" class="unread-dot" aria-label="Chưa đọc"></span>
                        <Icon name="chevron" :size="17" class="notification-chevron" />
                    </RouterLink>
                </li>
            </ul>
        </section>
    </div>
</template>

<style scoped>
.notifications-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
}

@media (min-width: 651px) {
    .notification-page {
        grid-area: 1 / 1;
    }
}

.notification-page {
    --notification-unread-background: #d9efe1;
    overflow: hidden;
    border: 1px solid #dfeae3;
    border-radius: 17px;
    background: #fff;
    color: #19372b;
}

.notification-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: clamp(16px, 4vw, 28px);
    background: #edf7f0;
}

.heading-icon {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 13px;
    background: var(--notification-unread-background);
    color: #235e41;
}

.notification-header h1 {
    margin: 0;
    font-size: clamp(23px, 4vw, 30px);
    line-height: 1.1;
}

.notification-header p {
    margin: 6px 0 0;
    color: #4c6959;
    font-size: 13px;
}

.mark-read,
.notification-filters button {
    padding: 8px 12px;
    border: 1px solid #cce1d3;
    border-radius: 9px;
    background: #fff;
    color: #205e40;
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
}

.notification-header .mark-read {
    margin-left: auto;
}

.mark-read:disabled {
    opacity: .6;
    cursor: wait;
}

.notification-filters {
    display: flex;
    gap: 8px;
    padding: 12px 16px;
    border-bottom: 1px solid #edf2ee;
}

.notification-filters button[aria-pressed="true"] {
    background: #e6f4eb;
}

.notification-filters button span {
    margin-left: 4px;
}

.notification-state {
    padding: 24px 16px;
    margin: 0;
    text-align: center;
    color: #52665b;
    font-size: 14px;
}

.notification-state p {
    margin: 0 0 10px;
}

.notification-list {
    padding: 0;
    margin: 0;
    list-style: none;
}

.notification-list li+li {
    border-top: 1px solid #edf2ee;
}

.notification-row {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 72px;
    padding: 12px 16px;
    text-decoration: none;
    color: inherit;
    font-size: 13px;
}

.notification-row.unread {
    background: var(--notification-unread-background);
}

.notification-row:hover {
    background: #e9f4ed;
}

.notification-row.unread:hover {
    background: #cce8d7;
}

.notification-avatar {
    flex: 0 0 35px;
    width: 35px;
    height: 35px;
}

.notification-copy {
    display: grid;
    flex: 1;
    min-width: 0;
    gap: 4px;
    overflow-wrap: anywhere;
}

.notification-excerpt {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
}

.notification-copy time,
.notification-excerpt {
    color: #526e5d;
}

.notification-copy time {
    font-size: 11px;
}

.unread-dot {
    flex: 0 0 7px;
    height: 7px;
    border-radius: 50%;
    background: #218652;
}

.notification-chevron {
    flex-shrink: 0;
    color: #526e5d;
}

@media (max-width: 550px) {
    .notification-header .mark-read {
        margin-left: 0;
    }

    .notification-row {
        gap: 8px;
        padding-inline: 10px;
    }
}
</style>
