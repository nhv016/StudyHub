<script setup>
import { inject, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../../../components/Icon.vue'
import BackNavButton from '../BackNavButton.vue'
import libraryHero from '../../../assets/library-hero.png'
import { loadDocumentLibrary, downloadDocumentFile } from '../../../api/index.js'
import PostDocumentViewer from '../posts/PostDocumentViewer.vue'

const props = defineProps({
    apiAvailable: Boolean,
    search: String,
    category: String,
})
const emit = defineEmits(['update:search', 'select-post', 'toast'])
const router = useRouter()
const systemSettings = inject('systemSettings')
const viewer = ref(null)
const documents = ref([])
const page = ref(0)
const hasMore = ref(false)
const loading = ref(false)
const error = ref(false)
let request
let searchTimer

async function loadPage(nextPage) {
    request?.abort()
    const controller = new AbortController()
    request = controller
    loading.value = true
    error.value = false
    try {
        const result = await loadDocumentLibrary({
            page: nextPage,
            search: props.search,
            category: props.category,
            signal: controller.signal,
        })
        if (controller.signal.aborted) return
        documents.value = nextPage === 1 ? result.items : [...documents.value, ...result.items]
        page.value = nextPage
        hasMore.value = result.hasMore
    } catch {
        if (!controller.signal.aborted) error.value = true
    } finally {
        if (!controller.signal.aborted) loading.value = false
    }
}

watch(() => [props.apiAvailable, props.search, props.category], ([available, search], previous) => {
    clearTimeout(searchTimer)
    request?.abort()
    documents.value = []
    page.value = 0
    hasMore.value = false
    error.value = false
    loading.value = available
    if (!available) return
    if (previous && search !== previous[1]) {
        searchTimer = setTimeout(() => loadPage(1), 250)
    } else {
        loadPage(1)
    }
}, { immediate: true })

onBeforeUnmount(() => {
    clearTimeout(searchTimer)
    request?.abort()
})

function getFiles(post) {
    if (post.attachments.length) return post.attachments
    return post.documentUrl ? [post] : []
}

function getFileFormat(post) {
    const files = getFiles(post)
    if (files.length > 1) return `${files.length} tệp`
    return files[0]?.file?.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toUpperCase() || 'Tệp'
}

function preview(post) {
    if (!systemSettings.enableDocPreview) return emit('select-post', post)
    const files = getFiles(post)
    if (files.length !== 1) {
        emit('select-post', post)
        return
    }
    viewer.value?.open(files[0].file, files[0].documentUrl)
}

function download(post) {
    downloadDocumentFile(getFiles(post)[0], (message) => emit('toast', message))
}
</script>

<template>
    <div class="library-layout">
        <BackNavButton label="Quay lại bảng tin" @click="router.push({ name: 'forum' })" />
        <section class="library" aria-labelledby="library-heading">
            <header class="library-hero">
                <img class="library-hero-image" :src="libraryHero" alt="" fetchpriority="high" />
                <h1 id="library-heading">Kho tài liệu</h1>
                <p>Tìm bài giảng, đề thi và tài liệu ôn tập theo học phần.</p>
            </header>

            <div class="library-panel">
                <div class="library-toolbar">
                    <label class="library-search">
                        <Icon name="search" :size="18" />
                        <input type="search" :value="search" aria-label="Tìm trong kho tài liệu"
                            placeholder="Tìm tên tài liệu, mã hoặc tên học phần…"
                            @input="emit('update:search', $event.target.value)" />
                    </label>
                    <span v-if="category && category !== 'Tất cả'" class="library-category">{{ category }}</span>
                </div>

                <ul v-if="documents.length" class="library-list" aria-label="Danh sách tài liệu">
                    <li v-for="post in documents" :key="post.id" class="library-row">
                        <span class="file-format" aria-hidden="true">
                            <Icon name="book" :size="18" />
                            <span>{{ getFileFormat(post) }}</span>
                        </span>
                        <div class="file-info">
                            <button type="button" class="file-title" @click="preview(post)">{{ post.title }}</button>
                            <div v-if="post.courseLabels.length" class="file-courses">{{ post.courseLabels.join(' / ')
                                }}</div>
                            <div class="file-meta">
                                <span v-if="post.documentType">{{ post.documentType }}</span>
                                <span v-if="post.academicYear">{{ post.academicYear }}</span>
                                <span>{{ post.author }}</span>
                            </div>
                        </div>
                        <div class="file-actions">
                            <button v-if="getFiles(post).length === 1" type="button" class="file-action"
                                :aria-label="`Tải xuống ${post.title}`" title="Tải xuống" @click="download(post)">
                                <Icon name="download" :size="18" />
                            </button>
                            <button type="button" class="file-action details-action"
                                :aria-label="`Xem bài đăng ${post.title}`" title="Xem bài đăng"
                                @click="emit('select-post', post)">
                                <Icon name="chevron" :size="18" />
                            </button>
                        </div>
                    </li>
                </ul>

                <p v-if="loading" class="library-status" role="status">Đang tải tài liệu…</p>
                <div v-else-if="error || !apiAvailable" class="library-status" role="status">
                    Chưa tải được kho tài liệu.
                    <button v-if="apiAvailable" type="button" class="more-button" @click="loadPage(page + 1)">Thử
                        lại</button>
                </div>
                <p v-else-if="!documents.length" class="library-status" role="status">
                    {{ search ? 'Không tìm thấy tài liệu phù hợp.' : 'Chưa có tài liệu công khai.' }}
                </p>
                <div v-else-if="hasMore" class="library-status">
                    <button type="button" class="more-button" @click="loadPage(page + 1)">Xem thêm tài liệu</button>
                </div>
            </div>
            <PostDocumentViewer ref="viewer" />
        </section>
    </div>
</template>

<style scoped>
.library-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
}

@media (min-width: 651px) {
    .library {
        grid-area: 1 / 1;
    }
}

.library {
    color: #15372b;
    min-width: 0;
}

.library-hero {
    min-height: 230px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: flex-start;
    padding: clamp(20px, 4vw, 38px);
    border-radius: 19px;
    position: relative;
    isolation: isolate;
    overflow: hidden;
    background: #143a2c;
    color: #fff;
}

.library-hero-image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: right center;
    z-index: -2;
}

.library-hero::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(90deg, #102f25f0 0%, #102f25bc 35%, #102f2533 60%, transparent 76%);
}

.library-hero h1 {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: clamp(36px, 5vw, 62px);
    font-weight: 500;
    letter-spacing: -.035em;
    line-height: 1.04;
    margin: 16px 0 8px;
}

.library-hero p {
    margin: 0;
    color: #e2eee7;
    font-size: 13px;
    line-height: 1.5;
    max-width: 28ch;
}

.library-panel {
    margin-top: 16px;
    background: #fff;
    border: 1px solid #e1e9e3;
    border-radius: 17px;
    box-shadow: 0 8px 28px #21382a0a;
}

.library-toolbar {
    padding: 14px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
}

.library-search {
    min-width: 0;
    flex: 1 1 230px;
    display: flex;
    gap: 9px;
    align-items: center;
    padding: 0 12px;
    background: #f4f8f5;
    color: #416852;
    border: 1px solid #dce7df;
    border-radius: 10px;
}

.library-search:focus-within {
    outline: 2px solid #55a480;
    outline-offset: 1px;
}

.library-search input {
    width: 100%;
    min-height: 41px;
    outline: none;
    border: 0;
    background: transparent;
    color: #15372b;
    font: inherit;
    font-size: 13px;
}

.library-category {
    font-size: 12px;
    font-weight: 600;
}

.library-list {
    list-style: none;
    margin: 0;
    padding: 0;
}

.library-row {
    display: grid;
    grid-template-columns: 45px minmax(0, 1fr) auto;
    align-items: center;
    gap: 11px;
    padding: 13px 14px;
    border-top: 1px solid #eaf0eb;
}

.library-row:hover {
    background: #fbfdfb;
}

.library-row:last-child {
    border-radius: 0 0 17px 17px;
}

.file-format {
    min-height: 48px;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 4px;
    background: #eaf4ed;
    color: #336a4d;
    font-size: 9px;
    font-weight: 800;
    border-radius: 10px;
}

.file-title {
    border: 0;
    background: none;
    padding: 0;
    color: #133a2b;
    text-align: left;
    overflow-wrap: anywhere;
    font: inherit;
    font-size: 14px;
    font-weight: 750;
    cursor: pointer;
}

.file-title:hover {
    color: #16704b;
    text-decoration: underline;
}

.file-courses {
    color: #2f6551;
    font-size: 11px;
    margin-top: 4px;
    overflow-wrap: anywhere;
}

.file-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 4px;
    font-size: 11px;
    color: #5a6e63;
}

.file-meta span+span::before {
    content: '·';
    margin-right: 8px;
}

.file-actions {
    display: flex;
    gap: 5px;
}

.file-action,
.more-button {
    display: inline-grid;
    place-items: center;
    min-width: 34px;
    min-height: 34px;
    border-radius: 8px;
    border: 1px solid #dce8df;
    background: #f5faf6;
    color: #256246;
    cursor: pointer;
}

.details-action {
    background: transparent;
    border-color: transparent;
}

.file-action:hover,
.more-button:hover {
    background: #e5f3ea;
}

.library-status {
    padding: 19px 14px;
    margin: 0;
    color: #52695c;
    text-align: center;
    font-size: 13px;
}

.more-button {
    padding: 0 12px;
    margin-inline: 6px;
    font-weight: 650;
}

@media (max-width: 520px) {
    .library-hero {
        min-height: 190px;
    }

    .library-row {
        padding-inline: 9px;
        grid-template-columns: 36px minmax(0, 1fr) auto;
        gap: 7px;
    }

    .file-actions {
        gap: 2px;
    }

    .file-action {
        min-width: 30px;
    }
}
</style>
