<script setup>
import { ref } from 'vue'
import Icon from '../../components/Icon.vue'

defineProps({
    modelValue: { type: String, required: true },
    options: { type: Object, required: true },
})

const emit = defineEmits(['update:modelValue'])
const open = ref(false)
const trigger = ref(null)

function close() {
    open.value = false
    trigger.value?.focus({ preventScroll: true })
}

function select(value) {
    emit('update:modelValue', value)
    close()
}
</script>

<template>
    <div class="sort-dropdown-container" @keydown.esc="open && ($event.stopPropagation(), close())">
        <button ref="trigger" class="sort-button" type="button" :aria-expanded="open" @click="open = !open">
            <span>{{ options[modelValue] || 'Mới nhất' }}</span>
            <Icon name="chevron" :size="13" :class="{ 'icon-rotated': open }" />
        </button>
        <div v-if="open" class="sort-backdrop" @click="close"></div>
        <div v-if="open" class="sort-menu">
            <button v-for="(label, value) in options" :key="value" type="button" class="sort-menu-item"
                :class="{ active: modelValue === value }" :aria-pressed="modelValue === value" @click="select(value)">
                <span>{{ label }}</span>
                <span v-if="modelValue === value" class="check-mark" aria-hidden="true">✓</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.sort-dropdown-container {
    position: relative;
    display: inline-block;
}

.sort-backdrop {
    position: fixed;
    inset: 0;
    z-index: 99;
}

.sort-button {
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
    height: var(--sort-height, 36px) !important;
    padding: 0 var(--sort-padding, 14px) !important;
    border: 1.5px solid #e2e8f0 !important;
    border-radius: 10px !important;
    background: #ffffff !important;
    color: #334155 !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    transition: all 0.2s ease !important;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
}

.sort-button:hover {
    background: #f8fafc !important;
    border-color: #cbd5e1 !important;
    color: #0f172a !important;
}

.sort-button svg {
    color: #64748b !important;
    transform: rotate(90deg) !important;
    transition: transform 0.2s ease !important;
}

.sort-button .icon-rotated {
    transform: rotate(-90deg) !important;
}

.sort-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 6px;
    min-width: 185px;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12);
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 3px;
    animation: dropdownFade 0.15s ease-out;
}

@keyframes dropdownFade {
    from {
        opacity: 0;
        transform: translateY(-6px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.sort-menu-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 9px 12px;
    border: none;
    background: transparent;
    color: #334155;
    font-size: 13px;
    font-weight: 500;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.15s ease;
}

.sort-menu-item:hover {
    background: #f1f5f9;
    color: #0f172a;
}

.sort-menu-item.active {
    color: #059669;
    background: #ecfdf5;
    font-weight: 700;
}

.check-mark {
    font-size: 13px;
}
</style>
