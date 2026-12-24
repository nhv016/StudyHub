<script setup>
import { computed, inject, ref } from 'vue'
import Icon from '../../../components/Icon.vue'
import { downloadDocumentFile } from '../../../api/index.js'
import PostDocumentViewer from './PostDocumentViewer.vue'

const props = defineProps({ post: { type: Object, required: true }, detail: Boolean, snapshot: Boolean })
const emit = defineEmits(['toast'])
const viewer = ref(null)
const systemSettings = inject('systemSettings')
const canPreview = computed(() => !props.snapshot && systemSettings.enableDocPreview)
const attachments = computed(() => props.post.attachments?.length ? props.post.attachments : [props.post])

function openAttachment(attachment) {
    if (!attachment.documentUrl) {
        emit('toast', 'Tệp tài liệu không khả dụng.')
        return
    }
    viewer.value.open(attachment.file || 'Tài liệu', attachment.documentUrl)
}
</script>

<template>
    <div v-for="(attachment, index) in attachments" :key="index" class="post-document">
        <component :is="canPreview ? 'button' : 'div'" :type="canPreview ? 'button' : undefined" class="document-open"
            :title="canPreview ? 'Nhấn để xem trước tài liệu' : undefined"
            @click.stop="canPreview && openAttachment(attachment)">
            <span class="document-icon" aria-hidden="true">{{ attachment.icon || '📁' }}</span>
            <span class="document-info">
                <strong>{{ attachment.file }}</strong>
                <small>{{ attachment.size || 'Tài liệu học tập' }}<template v-if="canPreview"> · Nhấn để xem
                        trước</template></small>
            </span>
        </component>
        <button v-if="!snapshot" type="button" class="document-download" title="Tải tài liệu về máy"
            aria-label="Tải tài liệu về máy"
            @click.stop="downloadDocumentFile(attachment, (message) => emit('toast', message))">
            <Icon name="download" :size="detail ? 24 : 20" />
        </button>
    </div>
    <PostDocumentViewer ref="viewer" />
</template>

<style scoped>
.post-document {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 12px 0;
    padding: 8px;
    border: 1px solid #e9eeea;
    border-radius: 8px;
    background: #f7f9f7;
}

.document-open {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
}

.document-open:hover strong {
    text-decoration: underline;
}

.document-icon {
    display: grid;
    place-items: center;
    flex: 0 0 32px;
    height: 32px;
    border-radius: 6px;
    background: #edf4ed;
}

.document-info {
    min-width: 0;
}

.document-info strong,
.document-info small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.document-info strong {
    color: #36463c;
    font-size: 12px;
}

.document-info small {
    margin-top: 3px;
    color: #64748b;
    font-size: 10px;
}

.document-download {
    flex: 0 0 36px;
    height: 36px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #64748b;
    cursor: pointer;
}

.document-download:hover,
.document-download:focus-visible {
    color: #10b981;
}
</style>
