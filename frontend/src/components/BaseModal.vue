<!-- src/features/user/BaseModal.vue -->
<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
    title: { type: String, default: '' },
    eyebrow: { type: String, default: '' },
    intro: { type: String, default: '' },
    icon: { type: String, default: 'chat' },
    iconType: { type: String, default: 'green' }, // 'green' | 'ai'
    maxWidth: { type: String, default: '480px' },
    variant: { type: String, default: 'default' }, // 'default' | 'composer'
})

const emit = defineEmits(['close'])

function handleKeyDown(e) {
    if (e.key === 'Escape') emit('close')
}

onMounted(() => {
    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
})

onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleKeyDown)
    document.body.style.overflow = ''
})
</script>

<template>
    <div class="modal-backdrop" @mousedown.self="emit('close')">
        <section class="modal-card" :class="{ 'modal-card--composer': props.variant === 'composer' }" role="dialog"
            aria-modal="true" :aria-label="props.title || undefined"
            :style="{ maxWidth: props.maxWidth, width: '100%' }">
            <!-- Chế độ mặc định cho AI Modal, Comments Modal... -->
            <template v-if="props.variant !== 'composer'">
                <button class="modal-close" type="button" aria-label="Đóng" @click="emit('close')">
                    <Icon name="close" />
                </button>

                <div v-if="props.icon" class="modal-icon" :class="`${props.iconType}-icon`">
                    <Icon :name="props.icon" :size="22" />
                </div>

                <span v-if="props.eyebrow" class="modal-eyebrow">{{ props.eyebrow }}</span>
                <h2 v-if="props.title">{{ props.title }}</h2>
                <p v-if="props.intro" class="modal-intro">{{ props.intro }}</p>

                <div class="modal-body-content">
                    <slot />
                </div>

                <div v-if="$slots.footer" class="modal-footer-content">
                    <slot name="footer" />
                </div>
            </template>

            <!-- Chế độ Composer (Trình soạn thảo hiện đại) -->
            <template v-else>
                <slot />
            </template>
        </section>
    </div>
</template>

<style scoped>
.modal-body-content {
    min-width: 0;
    width: 100%;
}

.modal-footer-content {
    margin-top: 1rem;
}

.modal-card--composer {
    padding: 0 !important;
    overflow: hidden !important;
    display: flex;
    flex-direction: column;
    max-height: min(90vh, 760px);
    border: 1px solid #e2e8f0;
    border-radius: 16px !important;
}
</style>