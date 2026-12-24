<!-- src/features/user/VoiceSearchModal.vue -->
<script setup>
import Icon from '../../components/Icon.vue'
import { useVoiceSearch } from '../../composables/useVoiceSearch.js'

const emit = defineEmits(['close', 'search', 'toast'])

const { isListening, transcript, message, startListening, stopAndSubmit } = useVoiceSearch({
    onResult: (text) => emit('search', text),
    onAutoClose: () => emit('close'),
    autoStart: true, // 👈 THÊM DÒNG NÀY (Để mở modal tìm kiếm là mic tự động nghe ngay)
})

function handleOrbClick() {
    if (isListening.value) {
        if (transcript.value.trim()) stopAndSubmit(transcript.value.trim())
        else emit('close')
    } else {
        startListening()
    }
}
</script>

<template>
    <div class="voice-search-backdrop" @mousedown.self="emit('close')">
        <section class="voice-search-dialog" role="dialog" aria-modal="true" aria-label="Tìm kiếm bằng giọng nói">
            <button type="button" class="voice-panel-close" aria-label="Đóng" @click="emit('close')">
                <Icon name="close" :size="18" />
            </button>

            <div class="voice-search-visual">
                <button type="button" class="voice-search-orb" :class="{ listening: isListening }"
                    @click="handleOrbClick">
                    <Icon name="mic" :size="38" />
                </button>
            </div>

            <p class="voice-status-label">
                {{ isListening ? 'Đang nghe… Hãy nói từ khóa tìm kiếm' : transcript ? 'Đã nhận dạng giọng nói' :
                    (message || 'Chưa nhận được giọng nói') }}
            </p>

            <div v-if="isListening" class="voice-wave voice-wave-large" aria-hidden="true">
                <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            </div>

            <div v-if="transcript" class="voice-transcript voice-transcript-large">{{ transcript }}</div>

            <button v-if="!isListening" type="button" class="voice-retry-button" @click="startListening">
                <Icon name="mic" :size="15" /> Thử lại
            </button>
        </section>
    </div>
</template>

<style scoped>
.voice-panel-close {
    padding: 0;
}

.voice-panel-close>svg {
    display: block;
}
</style>
