<script setup>
import { onBeforeUnmount, reactive, ref } from 'vue'
import Icon from '../../../components/Icon.vue'
import { fetchDocumentBlob } from '../../../utils/fileHelper.js'

const documentPreview = ref(null)
const documentPreviewDialog = ref(null)
const wordPreviewFrame = ref(null)
let documentCopyToastTimer
let previewRequest

function clearDocumentPreview() {
    previewRequest?.abort()
    window.clearTimeout(documentCopyToastTimer)
    if (documentPreview.value?.url) URL.revokeObjectURL(documentPreview.value.url)
    if (documentPreview.value?.downloadUrl) URL.revokeObjectURL(documentPreview.value.downloadUrl)
    documentPreview.value = null
}

async function open(name, source) {
    clearDocumentPreview()
    const request = new AbortController()
    previewRequest = request
    const isPdf = /\.pdf$/i.test(name)
    const isDocx = /\.docx$/i.test(name)
    const isText = /\.txt$/i.test(name)
    const preview = reactive({
        name,
        url: null,
        downloadUrl: null,
        text: '',
        zoom: 100,
        copyStatus: '',
        docxHtml: '',
        loading: true,
        error: '',
    })
    documentPreview.value = preview
    if (!documentPreviewDialog.value.open) documentPreviewDialog.value.showModal()

    try {
        const file = typeof source === 'string' ? await fetchDocumentBlob(source, request.signal) : source
        if (request.signal.aborted) return
        if (isPdf) {
            preview.url = URL.createObjectURL(file.slice(0, file.size, 'application/pdf'))
            return
        }
        preview.downloadUrl = URL.createObjectURL(file)
        if (!isDocx && !isText) {
            preview.error = 'Định dạng này chỉ hỗ trợ tải xuống.'
            return
        }
        if (isDocx) {
            const { renderAsync } = await import('docx-preview')
            const output = document.createElement('div')
            await renderAsync(file, output, output, {
                useBase64URL: true,
                renderAltChunks: false,
            })
            preview.docxHtml = `<!doctype html><meta charset="utf-8">
                <meta http-equiv="Content-Security-Policy"
                    content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">
                <style>
                    html { overflow-anchor: none; scrollbar-gutter: stable; }
                    body { margin: 0; background: #eef2f0; }
                    #word-stage { position: relative; margin-inline: auto; overflow: clip; }
                    #word-preview { position: absolute; inset: 0 auto auto 0; width: max-content; transform-origin: top left; }
                    #word-preview > .docx-wrapper { padding: 8px; background: transparent; }
                </style>
                <div id="word-stage"><div id="word-preview">${output.innerHTML}</div></div>`
        } else {
            preview.text = await file.text()
        }
    } catch {
        if (!request.signal.aborted) preview.error = 'Không thể mở tài liệu. Vui lòng thử lại.'
    } finally {
        preview.loading = false
    }
}

function setDocumentZoom(value, page = null) {
    const preview = documentPreview.value
    if (!preview) return
    const zoom = Math.max(50, Math.min(200, value))

    if (preview.docxHtml) {
        const doc = wordPreviewFrame.value?.contentDocument
        const content = doc?.getElementById('word-preview')
        const stage = doc?.getElementById('word-stage')
        if (!content || !stage) return

        const centerX = doc.documentElement.clientWidth / 2
        const centerY = doc.documentElement.clientHeight / 2
        const before = content.getBoundingClientRect()
        const pointX = (centerX - before.left) / (preview.zoom / 100)
        const pointY = (centerY - before.top) / (preview.zoom / 100)
        const width = content.offsetWidth
        const height = content.offsetHeight
        const scale = zoom / 100

        stage.style.width = `${width * scale}px`
        stage.style.height = `${height * scale}px`
        content.style.transform = `scale(${scale})`
        const after = stage.getBoundingClientRect()
        const pageBounds = page?.getBoundingClientRect()
        doc.defaultView.scrollBy(
            (pageBounds ? pageBounds.left + pageBounds.width / 2 : after.left + pointX * scale)
            - doc.documentElement.clientWidth / 2,
            after.top + pointY * scale - doc.documentElement.clientHeight / 2,
        )
    }

    preview.zoom = zoom
}

function stepDocumentZoom(direction) {
    const current = documentPreview.value.zoom / 10
    const next = direction > 0 ? Math.floor(current) + 1 : Math.ceil(current) - 1
    setDocumentZoom(next * 10)
}

function fitWordPreview() {
    const doc = wordPreviewFrame.value?.contentDocument
    if (!doc) return

    const centerY = doc.documentElement.clientHeight / 2
    let page
    let nearestDistance = Infinity
    for (const candidate of doc.querySelectorAll('#word-preview > .docx-wrapper > section')) {
        const { top, bottom } = candidate.getBoundingClientRect()
        const distance = Math.max(top - centerY, centerY - bottom, 0)
        if (distance < nearestDistance) {
            page = candidate
            nearestDistance = distance
        }
        if (distance === 0) break
    }

    if (page?.offsetWidth) {
        const availableWidth = doc.documentElement.clientWidth - 16
        setDocumentZoom(Math.floor(availableWidth / page.offsetWidth * 100), page)
    }
}

async function copyDocumentText() {
    const preview = documentPreview.value
    if (!preview?.text) return

    try {
        await navigator.clipboard.writeText(preview.text)
        preview.copyStatus = 'Đã sao chép'
    } catch {
        preview.copyStatus = 'Sao chép thất bại'
    }
    if (documentPreview.value !== preview) return
    window.clearTimeout(documentCopyToastTimer)
    documentCopyToastTimer = window.setTimeout(() => {
        preview.copyStatus = ''
    }, 2600)
}

defineExpose({ open })
onBeforeUnmount(clearDocumentPreview)
</script>

<template>
    <dialog ref="documentPreviewDialog" class="composer-document-preview" aria-label="Xem trước tài liệu" closedby="any"
        @click.stop @close="clearDocumentPreview" @keydown.esc.stop>
        <template v-if="documentPreview">
            <header>
                <strong>{{ documentPreview.name }}</strong>
                <div class="document-preview-actions">
                    <div v-if="!documentPreview.url && !documentPreview.loading && !documentPreview.error"
                        class="document-zoom-controls" role="group" aria-label="Thu phóng tài liệu">
                        <button type="button" class="document-copy-btn" aria-label="Thu nhỏ"
                            :disabled="documentPreview.zoom <= 50" @click="stepDocumentZoom(-1)">−</button>
                        <output aria-label="Mức thu phóng">{{ documentPreview.zoom }}%</output>
                        <button type="button" class="document-copy-btn" aria-label="Phóng to"
                            :disabled="documentPreview.zoom >= 200" @click="stepDocumentZoom(1)">+</button>
                        <button v-if="documentPreview.docxHtml" type="button" class="document-copy-btn"
                            title="Vừa chiều rộng" aria-label="Vừa chiều rộng" @click="fitWordPreview">
                            <Icon name="fit-width" :size="16" />
                        </button>
                    </div>
                    <button v-if="documentPreview.text" type="button" class="document-copy-btn"
                        title="Sao chép nội dung" aria-label="Sao chép nội dung" @click="copyDocumentText">
                        <Icon name="copy" :size="16" />
                    </button>
                    <a v-if="documentPreview.downloadUrl" class="document-copy-btn" :href="documentPreview.downloadUrl"
                        :download="documentPreview.name" title="Tải tệp xuống" aria-label="Tải tệp xuống">
                        <Icon name="download" :size="16" />
                    </a>
                    <button type="button" class="file-remove-btn" aria-label="Đóng xem trước"
                        @click="documentPreviewDialog.close()">
                        <Icon name="close" :size="16" />
                    </button>
                </div>
            </header>
            <iframe v-if="documentPreview.url" :src="documentPreview.url" title="Nội dung PDF" />
            <div v-else-if="documentPreview.docxHtml" class="document-word-viewport">
                <iframe ref="wordPreviewFrame" :srcdoc="documentPreview.docxHtml" sandbox="allow-same-origin"
                    title="Nội dung tài liệu Word" @load="setDocumentZoom(documentPreview.zoom)" />
            </div>
            <p v-else-if="documentPreview.loading" role="status">Đang mở tài liệu…</p>
            <p v-else-if="documentPreview.error" role="alert">{{ documentPreview.error }}</p>
            <pre
                v-else><span :style="{ zoom: documentPreview.zoom / 100 }">{{ documentPreview.text || 'Tệp không có nội dung văn bản.' }}</span></pre>
            <div v-if="documentPreview.copyStatus" class="toast-message document-copy-toast" role="status">
                <span aria-hidden="true">{{ documentPreview.copyStatus === 'Đã sao chép' ? '✓' : '!'
                    }}</span>
                {{ documentPreview.copyStatus }}
            </div>
        </template>
    </dialog>
</template>

<style scoped>
.composer-document-preview {
    box-sizing: border-box;
    width: min(1440px, calc(100vw - 24px));
    height: calc(100dvh - 24px);
    margin: auto;
    padding: clamp(8px, 2vw, 16px);
    border: 1px solid #d4e3dc;
    border-radius: 12px;
}

.composer-document-preview[open] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 12px;
}

.composer-document-preview::backdrop {
    background: rgb(15 23 42 / 60%);
}

.composer-document-preview header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: start;
    gap: 12px;
    overflow-wrap: anywhere;
}

.document-copy-toast {
    font-size: 13px;
    pointer-events: none;
}

.composer-document-preview iframe {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    border: 0;
}

.document-preview-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
}

.document-zoom-controls {
    display: flex;
    align-items: center;
    gap: 6px;
}

.document-zoom-controls output {
    min-width: 4ch;
    text-align: center;
    font-variant-numeric: tabular-nums;
}

.document-zoom-controls button:disabled {
    opacity: 0.45;
    cursor: default;
}

.document-word-viewport {
    min-height: 0;
    min-width: 0;
    overflow: hidden;
}

.document-copy-btn {
    display: inline-grid;
    place-items: center;
    min-height: 30px;
    padding: 4px 10px;
    border: 1px solid #d4e3dc;
    border-radius: 8px;
    background: #f0fdf4;
    color: #14532d;
    font-size: 13px;
    cursor: pointer;
}

.document-copy-btn:hover {
    background: #dcfce7;
}

.composer-document-preview pre {
    min-height: 0;
    margin: 0;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.file-remove-btn {
    box-sizing: border-box;
    padding: 0;
    flex: 0 0 26px;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 0;
    background: #ffffff;
    color: #64748b;
    display: grid;
    place-items: center;
    cursor: pointer;
}

.file-remove-btn svg {
    display: block;
}

.file-remove-btn:hover {
    background: #fee2e2;
    color: #dc2626;
}
</style>
