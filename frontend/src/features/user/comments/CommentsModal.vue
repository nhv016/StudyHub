<!-- src/features/user/CommentsModal.vue -->
<script setup>
import { ref } from 'vue'
import CommentInput from './CommentInput.vue'
import PostImageGallery from '../posts/PostImageGallery.vue'
import BaseModal from '../../../components/BaseModal.vue'

defineProps({
    post: { type: Object, default: null },
    comments: { type: Array, default: () => [] },
    user: { type: Object, default: null },
    busy: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'submit'])
const commentDraft = ref('')

function handleSubmit({ images, finish }) {
    emit('submit', {
        body: commentDraft.value.trim(),
        images,
        finish(success) {
            finish(success)
            if (success) commentDraft.value = ''
        },
    })
}
</script>

<template>
    <BaseModal title="Bình luận" eyebrow="THẢO LUẬN CỘNG ĐỒNG" :intro="post?.title || ''" icon="message"
        icon-type="green" @close="emit('close')">
        <div class="comments-list">
            <div v-for="comment in comments" :key="comment._id" class="comment-item">
                <span class="avatar avatar-mint avatar-small">
                    {{ (comment.author?.name || 'SV').slice(0, 2).toUpperCase() }}
                </span>
                <div>
                    <strong>{{ comment.author?.name || 'Sinh viên' }}</strong>
                    <p>{{ comment.body }}</p>
                    <PostImageGallery v-if="comment.images?.length" compact
                        :image-urls="comment.images.map(({ url }) => url)" title="Ảnh bình luận" />
                </div>
            </div>
            <p v-if="!comments.length" class="comments-empty">
                Chưa có bình luận. Hãy bắt đầu cuộc trò chuyện nhé.
            </p>
        </div>

        <CommentInput v-model="commentDraft" allow-images :user="user" :submitting="busy"
            :placeholder="user ? 'Viết bình luận...' : 'Đăng nhập để bình luận'" @submit="handleSubmit" />
    </BaseModal>
</template>