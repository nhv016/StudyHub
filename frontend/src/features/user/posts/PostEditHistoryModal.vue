<script setup>
import { onMounted, ref } from 'vue'
import BaseModal from '../../../components/BaseModal.vue'
import { request } from '../../../api/client.js'
import { mapPost } from '../../../utils/formatters.js'
import PostCard from './PostCard.vue'

const props = defineProps({ post: { type: Object, required: true } })
const emit = defineEmits(['close'])
const versions = ref([])
const loading = ref(true)
const error = ref('')
const timestamp = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh',
})

onMounted(async () => {
    try {
        const rows = await request(`/api/posts/${props.post.id}/edit-history`)
        versions.value = rows.map(({ savedAt, snapshot }) => ({ savedAt, post: mapPost(snapshot) }))
    } catch (err) {
        error.value = err.message || 'Không thể tải lịch sử chỉnh sửa.'
    } finally {
        loading.value = false
    }
})
</script>

<template>
    <BaseModal title="Lịch sử chỉnh sửa" icon="history" max-width="730px" @close="emit('close')">
        <p v-if="loading" role="status">Đang tải lịch sử…</p>
        <p v-else-if="error" role="alert">{{ error }}</p>
        <ol v-else class="edit-versions">
            <li v-for="(version, index) in versions" :key="index">
                <div class="version-label">
                    <strong>{{ index === versions.length - 1 ? 'Bản gốc' : index === 0 ? 'Bản mới nhất' : `Phiên bản
                        ${versions.length - index}` }}</strong>
                    <time :datetime="version.savedAt">{{ timestamp.format(new Date(version.savedAt)) }}</time>
                </div>
                <PostCard :post="version.post" snapshot />
            </li>
        </ol>
    </BaseModal>
</template>

<style scoped>
.edit-versions {
    display: grid;
    gap: 14px;
    list-style: none;
    padding: 0;
    margin: 0;
}

.edit-versions li {
    min-width: 0;
}

.version-label {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    align-items: baseline;
    margin-bottom: 6px;
    color: #51665d;
    font-size: 12px;
}

.version-label strong {
    color: #285949;
}
</style>
