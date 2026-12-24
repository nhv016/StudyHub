<script setup>
import { computed, ref } from 'vue'
import SearchHighlight from '../../../components/SearchHighlight.vue'
import Icon from '../../../components/Icon.vue'
import PostLikeIcon from './PostLikeIcon.vue'

const props = defineProps({
    post: { type: Object, required: true },
    liked: { type: Array, required: true },
    saved: { type: Array, required: true },
    commentCount: { type: Number, default: 0 },
    detail: Boolean,
    searchQuery: String,
})
const emit = defineEmits(['like', 'comment', 'save'])

const locallyLiked = computed(() => props.liked.includes(props.post.id))
const isLiked = computed(() => Boolean(props.post.isLiked || locallyLiked.value))
const isSaved = computed(() => Boolean(props.post.isSaved || props.saved.includes(props.post.id)))
const likeCount = computed(() => (props.post.likes ?? 0) + Number(locallyLiked.value && !props.post.isLiked))
const iconSize = computed(() => props.detail ? 24 : 20)
const heartBurst = ref(0)

function handleLike() {
    heartBurst.value = isLiked.value ? 0 : heartBurst.value + 1
    emit('like', props.post)
}
</script>

<template>
    <div class="post-footer" :class="{ 'is-detail': detail }">
        <div>
            <template v-if="post.status !== 'pending'">
                <button type="button" class="post-action" :class="{ 'is-liked': isLiked }"
                    :title="isLiked ? 'Bỏ thích bài viết' : 'Thích bài viết'" :aria-pressed="isLiked"
                    :aria-label="`${isLiked ? 'Bỏ thích' : 'Thích'} · ${likeCount} lượt thích`"
                    @click.stop="handleLike">
                    <PostLikeIcon :liked="isLiked" :size="iconSize" :count="heartBurst" />
                    <span>{{ likeCount }}</span>
                </button>
                <button type="button" class="post-action" title="Bình luận" :aria-label="`${commentCount} bình luận`"
                    @click.stop="emit('comment', post)">
                    <Icon name="message" :size="iconSize" />
                    <span>{{ commentCount }}</span>
                </button>
            </template>
        </div>
        <button type="button" class="post-action" :class="{ 'is-saved': isSaved }" :aria-pressed="isSaved"
            @click.stop="emit('save', post)">
            <Icon name="bookmark" :size="iconSize" />
            <SearchHighlight v-if="isSaved" text="Đã lưu" :query="searchQuery" />
            <span v-else>Lưu lại</span>
        </button>
    </div>
</template>

<style scoped>
.post-footer {
    --post-action-size: 12px;
    --post-action-gap: 7px;
}

.post-footer.is-detail {
    --post-action-size: 15px;
    --post-action-gap: 6px;
    margin-top: 1rem;
}

.post-footer.is-detail>div {
    gap: 18px;
}

.post-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--post-action-gap);
    min-width: 52px;
    min-height: 44px;
    padding: 0 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #64748b;
    font: inherit;
    font-size: var(--post-action-size);
    font-weight: 600;
    cursor: pointer;
}

.post-action>svg {
    stroke-width: 2;
}

.post-action:hover,
.post-action:focus-visible {
    color: #10b981;
}

.post-action.is-liked {
    color: #dc3458;
}

.post-action.is-saved {
    color: var(--primary, #10b981);
}

.post-action.is-saved>svg {
    fill: currentColor;
}
</style>
