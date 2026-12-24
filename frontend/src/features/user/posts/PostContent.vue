<script setup>
import SearchHighlight from '../../../components/SearchHighlight.vue'
import { splitSearchHighlights } from '../../../utils/searchHighlight.js'
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps({
    title: { type: String, required: true },
    body: { type: String, default: '' },
    detail: Boolean,
    fullBody: Boolean,
    searchQuery: String,
})

const previewLimit = 260
const expanded = ref(false)
const canExpand = computed(() => !props.fullBody && !bodyMatches.value && (props.body?.length ?? 0) > previewLimit)
const bodyMatches = computed(() => splitSearchHighlights(props.body || '', props.searchQuery || '').some((part) => part.match))
const visibleBody = computed(() =>
    canExpand.value && !expanded.value ? props.body.slice(0, previewLimit).trimEnd() + '…' : props.body,
)

watch(() => [props.title, props.body], () => { expanded.value = false })

async function toggleExpanded(event) {
    const button = event.currentTarget
    const isCollapsing = expanded.value
    expanded.value = !expanded.value
    if (!isCollapsing) return

    await nextTick()
    if (!button.isConnected || expanded.value) return

    const topbarBottom = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
    const filterBottom = props.detail ? 0
        : document.querySelector('.sticky-filter-bar.is-stuck')?.getBoundingClientRect().bottom ?? 0
    const { top, bottom } = button.getBoundingClientRect()
    if (top < Math.max(0, topbarBottom, filterBottom) || bottom > window.innerHeight) {
        button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
}
</script>

<template>
    <div class="post-copy" :class="{ 'is-detail': detail, 'has-title-only': !body }">
        <component :is="detail ? 'h1' : 'h3'" class="post-copy-title">
            <SearchHighlight :text="title" :query="searchQuery" />
        </component>
        <p v-if="body" class="post-copy-body">
            <SearchHighlight :text="visibleBody" :query="searchQuery" />
            <button v-if="canExpand" type="button" class="post-read-more" :aria-expanded="expanded"
                @click.stop="toggleExpanded">
                {{ expanded ? 'Thu gọn' : 'Xem thêm' }}
            </button>
        </p>
    </div>
</template>

<style scoped>
.post-copy {
    --post-title-size: 16px;
    --post-body-size: 14px;
    margin-top: 12px;
    overflow-wrap: anywhere;
}

.post-copy.is-detail {
    --post-title-size: 20px;
    --post-body-size: 17px;
}

.post-copy.has-title-only {
    padding-bottom: 10px;
}

.post-copy-title {
    margin: 0 0 8px;
    color: #1e293b;
    font-size: var(--post-title-size);
    font-weight: 700;
    line-height: 1.35;
}

.post-copy-body {
    margin: 0;
    color: #334155;
    font-size: var(--post-body-size);
    line-height: 1.65;
    white-space: pre-line;
}

.post-read-more {
    display: inline;
    margin-inline-start: 5px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--primary, #10b981);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
}

.post-read-more:hover,
.post-read-more:focus-visible {
    text-decoration: underline;
}
</style>
