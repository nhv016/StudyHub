<script setup>
import { computed, nextTick, onUnmounted, ref, useId } from 'vue'
import { foldVietnamese } from '../../utils/searchHighlight.js'

const props = defineProps({
    label: { type: String, required: true },
    options: { type: Array, default: null },
    suggestions: { type: Array, default: null },
    standalone: Boolean,
    disabled: Boolean,
    placeholder: { type: String, default: 'Nhập từ khóa' },
})

const emit = defineEmits(['suggestion-selected'])
const value = defineModel({ type: String, default: '' })
const controlsId = useId()
const menuId = useId()
const menu = ref(null)
const filterRoot = ref(null)
const selectedValue = computed(() => value.value === 'all' ? '' : value.value)
const normalizeSuggestion = (text) => foldVietnamese(text).replace(/[-–—−]/g, "-")
const choices = computed(() => {
    if (props.standalone) return props.options ?? []
    if (!props.suggestions) return [['', 'Tất cả'], ...(props.options ?? [])]
    const query = normalizeSuggestion(value.value.trim().replace(/^#/, ''))
    return props.suggestions.filter(([key, label]) => normalizeSuggestion(key).includes(query) || normalizeSuggestion(label).includes(query)).slice(0, 50)
})
const selectedLabel = computed(() =>
    choices.value.find(([key]) => key === selectedValue.value)?.[1] ?? selectedValue.value,
)
const editing = ref(false)
const active = computed(() => Boolean(value.value && value.value !== 'all'))
const visible = computed(() => props.standalone || active.value || editing.value)
const trigger = ref(null)
const control = ref(null)

async function openControl(event) {
    editing.value = true
    if (event.detail > 0 && !props.suggestions) return

    await nextTick()
    control.value?.focus()
}

function showSuggestions() {
    if (props.suggestions && !menu.value?.matches(':popover-open')) menu.value?.showPopover()
}

function finishEditing() {
    if (props.suggestions && menu.value?.matches(':popover-open')) menu.value.hidePopover()
    editing.value = false
    trigger.value?.focus()
}

function handleFocusOut(event) {
    if (event.currentTarget.contains(event.relatedTarget)) return
    if (menu.value?.matches(':popover-open')) {
        if (props.suggestions && event.relatedTarget) menu.value.hidePopover()
        return
    }
    editing.value = false
}

function dismissSuggestionsOutside(event) {
    if (!event.composedPath().includes(filterRoot.value)) menu.value?.hidePopover()
}

function dismissSuggestionsOnEscape(event) {
    if (!props.suggestions) return
    event.stopPropagation()
    finishEditing()
}

function positionMenu(event) {
    const anchor = control.value
    const popup = menu.value
    if (!anchor || !popup || (event?.type === 'scroll' && popup.contains(event.target))) return

    const bounds = anchor.getBoundingClientRect()
    const width = Math.min(Math.max(bounds.width, 220), window.innerWidth - 16)
    const below = window.innerHeight - bounds.bottom - 14
    const above = bounds.top - 14
    const openAbove = below < 160 && above > below
    popup.style.width = `${width}px`
    popup.style.left = `${Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8))}px`
    popup.style.setProperty('--column-filter-menu-height', `${Math.max(0, Math.min(280, openAbove ? above : below))}px`)
    popup.style.top = openAbove ? 'auto' : `${bounds.bottom + 6}px`
    popup.style.bottom = openAbove ? `${window.innerHeight - bounds.top + 6}px` : 'auto'
}

function removePositionListeners() {
    window.removeEventListener('scroll', positionMenu, true)
    window.removeEventListener('resize', positionMenu)
    document.removeEventListener('pointerdown', dismissSuggestionsOutside, true)
}

function toggleMenu(event) {
    if (event.newState === 'open') {
        positionMenu()
        window.addEventListener('scroll', positionMenu, true)
        window.addEventListener('resize', positionMenu)
        if (props.suggestions) document.addEventListener('pointerdown', dismissSuggestionsOutside, true)
    } else {
        removePositionListeners()
        if (props.suggestions) editing.value = false
    }
}

onUnmounted(removePositionListeners)

function selectOption(key) {
    value.value = key
    if (props.suggestions) emit('suggestion-selected', key)
    menu.value.hidePopover()
    editing.value = false
    if (!key) trigger.value?.focus()
}

function moveOptionFocus(event, step) {
    const buttons = Array.from(menu.value.querySelectorAll('.column-filter-option'))
    const current = buttons.indexOf(event.target)
    const next = current === -1 ? (step > 0 ? 0 : buttons.length - 1)
        : (current + step + buttons.length) % buttons.length
    buttons[next]?.focus()
}
</script>

<template>
    <div ref="filterRoot" class="column-filter" :class="{ 'column-filter-standalone': standalone }"
        @focusout="handleFocusOut">
        <button v-if="!standalone" ref="trigger" type="button" class="column-filter-trigger" :class="{ active }"
            :aria-controls="controlsId" :aria-expanded="visible" @click="openControl">
            {{ label }} <span aria-hidden="true">▾</span>
        </button>
        <div :id="controlsId" class="column-filter-controls" :class="{ visible }">
            <template v-if="options">
                <button ref="control" type="button" class="column-filter-choice" :popovertarget="menuId"
                    :disabled="disabled" :aria-label="`${standalone ? label : 'Lọc ' + label}: ${selectedLabel}`"
                    :title="selectedLabel">
                    <span>{{ selectedLabel }}</span><span class="column-filter-chevron" aria-hidden="true"></span>
                </button>
            </template>
            <form v-else class="column-filter-form" @submit.prevent="finishEditing"
                @keydown.esc.stop.prevent="finishEditing">
                <input ref="control" v-model="value" :aria-label="'Lọc ' + label"
                    :class="{ 'column-filter-input-neutral': suggestions }"
                    :aria-controls="suggestions ? menuId : undefined" :placeholder="placeholder" maxlength="120"
                    @focus="showSuggestions" @click="showSuggestions" @input="showSuggestions"
                    @keydown.down="suggestions && ($event.preventDefault(), moveOptionFocus($event, 1))" />
                <button v-if="value" type="button" :aria-label="'Xóa lọc ' + label"
                    @click="value = ''; finishEditing()">×</button>
            </form>
            <div v-if="options || suggestions" :id="menuId" ref="menu" :popover="suggestions ? 'manual' : 'auto'"
                class="column-filter-menu" role="group" :aria-label="standalone ? label : 'Lọc ' + label"
                @beforetoggle="toggleMenu" @keydown.esc="dismissSuggestionsOnEscape">
                <div class="column-filter-options">
                    <button v-for="[key, text] in choices" :key="key" type="button" class="column-filter-option"
                        :class="{ selected: key === selectedValue }" :aria-pressed="key === selectedValue"
                        :autofocus="!suggestions && key === selectedValue" @click="selectOption(key)"
                        @keydown.down.prevent="moveOptionFocus($event, 1)"
                        @keydown.up.prevent="moveOptionFocus($event, -1)">
                        <span>{{ text }}</span>
                        <span v-if="key === selectedValue" class="column-filter-check" aria-hidden="true">✓</span>
                    </button>
                    <span v-if="suggestions && !choices.length" class="column-filter-empty">Không tìm thấy kết
                        quả.</span>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.column-filter-trigger {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
    border-radius: 4px;
}

.column-filter-trigger:hover,
.column-filter-trigger.active {
    color: #1d4ed8;
    background: #e5eefc;
}

.column-filter-controls {
    width: 100%;
    min-width: 76px;
    max-width: 172px;
    height: 30px;
    margin-top: 6px;
    visibility: hidden;
}

.column-filter-standalone .column-filter-controls {
    margin-top: 0;
}

.column-filter-choice:disabled {
    cursor: default;
    opacity: 0.65;
}

.column-filter-controls.visible {
    visibility: visible;
}

.column-filter-choice,
.column-filter-controls input {
    width: 100%;
    min-width: 0;
    height: 30px;
    box-sizing: border-box;
    padding: 4px 9px;
    color: #334155;
    background: #fff;
    border: 1px solid #d6dee8;
    border-radius: 7px;
    font: inherit;
    font-weight: 500;
}

.column-filter-choice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    text-align: left;
    cursor: pointer;
}

.column-filter-choice span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.column-filter-chevron {
    flex: 0 0 6px;
    height: 6px;
    margin: -3px 2px 0 0;
    border-right: 1.5px solid #64748b;
    border-bottom: 1.5px solid #64748b;
    transform: rotate(45deg);
}

.column-filter-choice:hover,
.column-filter-controls input:hover {
    border-color: #a8b5c5;
}

.column-filter-menu {
    position: fixed;
    inset: auto;
    box-sizing: border-box;
    margin: 0;
    overflow: hidden;
    border: 1px solid #dce5ef;
    border-radius: 10px;
    background: #fff;
    color: #334155;
    box-shadow: 0 8px 24px rgb(15 23 42 / 14%);
}

.column-filter-options {
    box-sizing: border-box;
    max-height: calc(var(--column-filter-menu-height, 280px) - 2px);
    padding: 5px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: #a8b8ce #edf2f8;
}

.column-filter-option {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 7px 9px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.35;
    text-align: left;
    cursor: pointer;
}

.column-filter-option:hover {
    background: #f1f5f9;
}

.column-filter-option.selected {
    background: #eff6ff;
    color: #1d4ed8;
    font-weight: 600;
}

.column-filter-check {
    flex-shrink: 0;
}

.column-filter button:focus-visible,
.column-filter input:focus-visible {
    outline: none;
    background: #e4eefc;
}

.column-filter input.column-filter-input-neutral,
.column-filter input.column-filter-input-neutral:focus-visible {
    background: #fff;
}

.column-filter-empty {
    display: block;
    padding: 7px 9px;
    color: #64748b;
    font-size: 12px;
}

.column-filter-form {
    display: flex;
    gap: 4px;
    margin: 0;
}

.column-filter-form button {
    padding-inline: 5px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
}
</style>
