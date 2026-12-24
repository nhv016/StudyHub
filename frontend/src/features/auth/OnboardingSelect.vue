<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue'
import Icon from '../../components/Icon.vue'
import { foldVietnamese } from '../../utils/searchHighlight.js'

const props = defineProps({
    modelValue: { type: [String, Number], default: '' },
    options: { type: Array, required: true },
    placeholder: { type: String, required: true },
    label: { type: String, required: true },
    searchable: Boolean,
    disabled: Boolean,
    inactive: Boolean,
})
const emit = defineEmits(['update:modelValue', 'open'])
const panelId = useId()
const trigger = ref(null)
const panel = ref(null)
const searchInput = ref(null)
const open = ref(false)
const query = ref('')
const position = ref({})
const opensAbove = ref(true)

const items = computed(() => props.options.map(option => typeof option === 'object'
    ? option : { value: option, label: String(option) }))
const selected = computed(() => items.value.find(item => item.value === props.modelValue))
const visibleItems = computed(() => {
    const term = foldVietnamese(query.value.trim())
    const matched = items.value.filter(item => foldVietnamese(item.label).includes(term))
    return props.searchable && selected.value && matched.includes(selected.value)
        ? [selected.value, ...matched.filter(item => item !== selected.value)]
        : matched
})

function close(restoreFocus = false) {
    open.value = false
    query.value = ''
    if (restoreFocus) trigger.value?.focus()
}

function choose(value) {
    emit('update:modelValue', value === props.modelValue ? '' : value)
    close(true)
}

function placePanel() {
    if (!trigger.value) return
    const rect = trigger.value.getBoundingClientRect()
    const viewport = document.documentElement
    if (rect.bottom <= 0 || rect.top >= viewport.clientHeight) return close()
    const above = rect.top - 12
    const below = viewport.clientHeight - rect.bottom - 12
    opensAbove.value = above >= Math.min(250, below)
    const space = opensAbove.value ? above : below
    const width = Math.min(viewport.clientWidth - 16, Math.max(rect.width, props.searchable ? 200 : 108))
    const left = Math.min(Math.max(8, rect.left), viewport.clientWidth - width - 8)
    position.value = {
        left: `${left}px`,
        width: `${width}px`,
        maxHeight: `${Math.max(0, Math.min(250, space))}px`,
        ...(opensAbove.value ? { bottom: `${viewport.clientHeight - rect.top + 6}px` } : { top: `${rect.bottom + 6}px` }),
    }
}

function toggle() {
    if (open.value) return close()
    if (props.disabled || props.inactive) return
    emit('open')
    placePanel()
    open.value = true
    nextTick(() => (searchInput.value ?? panel.value?.querySelector('.option-item'))?.focus({ preventScroll: true }))
}

function outside(event) {
    if (!trigger.value?.contains(event.target) && !panel.value?.contains(event.target)) close()
}

function handleKeys(event) {
    if (event.key === 'Escape') {
        event.stopPropagation()
        close(true)
        return
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
    const buttons = [...panel.value.querySelectorAll('.option-item')]
    if (!buttons.length) return
    event.preventDefault()
    const current = buttons.indexOf(document.activeElement)
    const next = current < 0 ? (event.key === 'ArrowDown' ? 0 : buttons.length - 1)
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
    buttons[next].focus()
}

watch(() => props.inactive || props.disabled, (inactive) => { if (inactive) close() })
watch(open, (visible, _, onCleanup) => {
    if (!visible) return
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    window.addEventListener('resize', placePanel)
    window.addEventListener('scroll', placePanel, true)
    onCleanup(() => {
        document.removeEventListener('pointerdown', outside)
        document.removeEventListener('focusin', outside)
        window.removeEventListener('resize', placePanel)
        window.removeEventListener('scroll', placePanel, true)
    })
})
</script>

<template>
    <button ref="trigger" type="button" class="select-trigger" :class="{ 'is-open': open }"
        :aria-label="selected ? `${label}, ${selected.label}` : label" :aria-expanded="open"
        :aria-controls="open ? panelId : undefined" :disabled="disabled || inactive" @click="toggle"
        @keydown.down.prevent="!open && toggle()" @keydown.esc="close()">
        <span :class="{ placeholder: !selected }">{{ selected?.label || placeholder }}</span>
        <Icon name="chevron" :size="14" class="select-arrow" />
    </button>
    <Teleport to="body">
        <div v-if="open" :id="panelId" ref="panel" class="select-panel" :style="position"
            :class="{ 'opens-above': opensAbove }" role="group" :aria-label="label" @keydown="handleKeys">
            <div v-if="searchable" class="select-search">
                <Icon name="search" :size="15" />
                <input ref="searchInput" v-model="query" type="search" autocomplete="off" :aria-label="`Tìm ${label}`"
                    placeholder="Tìm kiếm…"
                    @keydown.enter.prevent="visibleItems.length && choose(visibleItems[0].value)" />
            </div>
            <div class="select-options">
                <button v-for="item in visibleItems" :key="item.value" type="button" class="option-item"
                    :aria-pressed="item.value === modelValue" @click="choose(item.value)">
                    <span>{{ item.label }}</span>
                    <span v-if="item.value === modelValue" aria-hidden="true">✓</span>
                </button>
                <p v-if="!visibleItems.length" class="select-empty">Không tìm thấy kết quả.</p>
            </div>
        </div>
    </Teleport>
</template>

<style scoped>
.select-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: .65rem .8rem;
    border: 1px solid #dbe3ee;
    border-radius: 10px;
    background: #f8fafc;
    color: #0f172a;
    font: inherit;
    font-size: .9rem;
    text-align: left;
    cursor: pointer;
}

.select-trigger span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.select-trigger .placeholder {
    color: #64748b;
}

.select-trigger:is(:hover, :focus-visible, .is-open) {
    border-color: #10b981;
    background: #fff;
}

.select-trigger:disabled {
    cursor: default;
}

.select-arrow {
    flex: none;
    color: #64748b;
    transform: rotate(90deg);
}

.is-open .select-arrow {
    transform: rotate(-90deg);
}

.select-panel {
    position: fixed;
    z-index: 80;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    overflow: hidden;
    border: 1px solid #dbe3ee;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 8px 25px #0f172a20;
}

.select-panel.opens-above {
    box-shadow: 0 -6px 22px #0f172a20;
}

.select-search {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    color: #64748b;
    background: #f8fafc;
    border-bottom: 1px solid #edf2f7;
}

.select-search input:focus {
    outline: none;
}

.select-search input {
    flex: 1;
    min-width: 0;
    padding: 4px 0;
    border: 0;
    background: transparent;
    color: #0f172a;
    font: inherit;
    font-size: .88rem;
}

.select-options {
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    padding: 4px;
}

.option-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    width: 100%;
    padding: 8px 10px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: #334155;
    font: inherit;
    font-size: .88rem;
    line-height: 1.4;
    text-align: left;
    cursor: pointer;
}

.option-item:is(:hover, :focus-visible) {
    background: #f1f5f9;
}

.option-item[aria-pressed="true"] {
    background: #ecfdf5;
    color: #047857;
    font-weight: 600;
}

.select-empty {
    padding: 12px 8px;
    margin: 0;
    color: #64748b;
    font-size: .85rem;
    text-align: center;
}
</style>
