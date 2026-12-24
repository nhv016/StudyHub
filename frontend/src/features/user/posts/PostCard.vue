<!-- src/features/user/posts/PostCard.vue -->
<script setup>
import { computed } from 'vue'
import PostHeader from './PostHeader.vue'
import PostActions from './PostActions.vue'
import PostAttachment from './PostAttachment.vue'
import PostContent from './PostContent.vue'
import PostImageGallery from './PostImageGallery.vue'

const props = defineProps({
    post: { type: Object, required: true },
    snapshot: Boolean,
    searchQuery: String,
    user: { type: Object, default: null },
    liked: { type: Array, default: () => [] },
    saved: { type: Array, default: () => [] },
})

const emit = defineEmits(['select', 'like', 'save', 'delete', 'report', 'edit', 'history', 'toast'])

const imageUrls = computed(() => {
    const { imageUrls, isImage, documentUrl } = props.post
    if (imageUrls?.length) return imageUrls
    return isImage && documentUrl ? [documentUrl] : []
})

</script>

<template>
    <article class="post-card" :style="{ cursor: snapshot ? undefined : 'pointer' }"
        @click="!snapshot && emit('select', post)">
        <PostHeader :key="post.id" :post="post" :user="user" :search-query="searchQuery" :snapshot="snapshot"
            @delete="emit('delete', $event)" @report="emit('report', $event)" @edit="emit('edit', $event)"
            @history="emit('history', $event)" @toast="emit('toast', $event)" />

        <!-- 2. NỘI DUNG BÀI VIẾT -->
        <PostContent :key="post.id" :title="post.title" :body="post.body" :search-query="searchQuery"
            :full-body="snapshot" />

        <!-- 3A. HÌNH ẢNH ĐÍNH KÈM (HỎI ĐÁP / THẢO LUẬN) -->
        <PostImageGallery v-if="imageUrls.length" :key="post.id" :image-urls="imageUrls" :title="post.title"
            :snapshot="snapshot" />

        <!-- 3B. TÀI LIỆU ĐÍNH KÈM (PDF / DOCX / TXT) -->
        <PostAttachment v-else-if="post.file || post.attachments?.length" :post="post" :snapshot="snapshot"
            @toast="emit('toast', $event)" />

        <PostActions :search-query="searchQuery" v-if="!snapshot" :key="post.id" :post="post" :liked="liked"
            :saved="saved" :comment-count="post.comments ?? 0" @like="emit('like', $event)"
            @comment="emit('select', post)" @save="emit('save', $event)" />

    </article>
</template>

<style scoped>
.post-card {
    min-width: 0;
    max-width: 100%;
}
</style>