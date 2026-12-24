<script setup>
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { splitSearchHighlights } from '../utils/searchHighlight.js'

const props = defineProps({
    text: { type: String, required: true },
    query: { type: String, default: '' },
    expandable: Boolean,
})

const textId = useId()
const probe = ref(null)
const overflowing = ref(false)
const expandedByUser = ref(null)
let observer
const parts = computed(() => splitSearchHighlights(props.text, props.query))
const expanded = computed(() => expandedByUser.value ?? parts.value.some(({ match }) => match))

function measureOverflow() {
    const preview = probe.value
    if (preview) overflowing.value = preview.scrollHeight > preview.clientHeight + 1
}

watch(() => [props.text, props.query], () => {
    expandedByUser.value = null
    measureOverflow()
}, { flush: 'post' })

onMounted(() => {
    if (!probe.value) return
    measureOverflow()
    observer = new ResizeObserver(measureOverflow)
    observer.observe(probe.value)
})

onUnmounted(() => observer?.disconnect())
</script>

<template>
    <component :is="expandable ? 'div' : 'span'" :class="{ 'description-preview': expandable }">
        <component :is="expandable ? 'div' : 'span'" :id="expandable ? textId : undefined"
            :class="{ 'description-text': expandable, 'description-clamp': expandable && !expanded }"><template
                v-for="(part, index) in parts" :key="index"><mark v-if="part.match">{{ part.text }}</mark><template
                    v-else>{{ part.text }}</template></template></component>
        <template v-if="expandable">
            <div ref="probe" aria-hidden="true" class="description-text description-clamp description-probe">{{ text }}
            </div>
            <button v-if="overflowing" type="button" class="description-toggle" :aria-expanded="expanded"
                :aria-controls="textId" :aria-label="expanded ? 'Thu gọn mô tả' : 'Mở toàn bộ mô tả'"
                @click="expandedByUser = !expanded">{{ expanded ? 'Thu gọn' : '…' }}</button>
        </template>
    </component>
</template>

<style scoped>
mark {
    border-radius: 2px;
    background: #fde68a;
    color: #422006;
}

.description-preview {
    position: relative;
}

.description-text {
    color: #475569;
    font-size: 13px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.description-clamp {
    max-block-size: 3lh;
    overflow: hidden;
}

.description-probe {
    position: absolute;
    inset: 0 0 auto;
    visibility: hidden;
    pointer-events: none;
}

.description-toggle {
    margin-top: 3px;
    padding: 0 5px;
    border: 0;
    border-radius: 4px;
    background: #eef4ff;
    color: #245494;
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
}

.description-toggle:hover {
    background: #dbeafe;
}
</style>
