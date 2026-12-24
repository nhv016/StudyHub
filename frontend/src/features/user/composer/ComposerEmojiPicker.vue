<script setup>
import { ref, watch } from 'vue'
import Icon from '../../../components/Icon.vue'

const emit = defineEmits(['select'])
const open = ref(false)
const picker = ref(null)
const trigger = ref(null)
const placement = ref({})

watch(open, (visible, _, onCleanup) => {
    if (!visible) return
    function position() {
        const anchor = picker.value
        if (!anchor) return
        const rect = anchor.getBoundingClientRect()
        const boundary = anchor.closest('.composer-shell, .ci-field-box')?.getBoundingClientRect()
        const min = Math.max(0, boundary?.left ?? 0) + 8
        const max = Math.min(document.documentElement.clientWidth, boundary?.right ?? Infinity) - 8
        const width = Math.min(220, max - min)
        const left = Math.max(min, Math.min(rect.right - width, max - width))
        placement.value = { width: `${width}px`, left: `${left - rect.left}px` }
    }
    function closeOutside(event) {
        if (!picker.value?.contains(event.target)) open.value = false
    }
    position()
    window.addEventListener('resize', position)
    document.addEventListener('pointerdown', closeOutside)
    onCleanup(() => {
        window.removeEventListener('resize', position)
        document.removeEventListener('pointerdown', closeOutside)
    })
})

function closeOnEscape(event) {
    if (!open.value) return
    event.stopPropagation()
    open.value = false
    trigger.value?.focus()
}
const emojis = Array.from(new Intl.Segmenter().segment('😀😃😄😁😆😅😂🤣🙂😊😍🥰😘😎🤩🥳😇🙃😉🤔🤭🤫🤯😴😢😭😤😮😱🥺🙄😬😅👍👎👏🙌🙏💪🤝✌️👋🫶❤️🧡💛💚💙💜🤍💔🔥✨⭐🎉🎊💯✅❌❓💡📚📖📝🎓💻📌📎🧠🚀🎯🏆☕🌱🌻🍀🎵📷'), ({ segment }) => segment)
const options = [...new Set(emojis)]
</script>

<template>
    <div ref="picker" class="emoji-picker" @keydown.esc="closeOnEscape"
        @focusout="$event.relatedTarget && !$event.currentTarget.contains($event.relatedTarget) && (open = false)">
        <button ref="trigger" type="button" class="emoji-trigger" aria-label="Chèn emoji" title="Chèn emoji"
            :aria-expanded="open" @click="open = !open">
            <Icon name="smile" :size="18" />
        </button>
        <div v-if="open" class="emoji-options" :style="placement" aria-label="Chọn emoji">
            <button v-for="emoji in options" :key="emoji" type="button" @click="open = false; emit('select', emoji)">{{
                emoji }}</button>
        </div>
    </div>
</template>

<style scoped>
.emoji-picker {
    position: relative;
}

.emoji-trigger {
    display: grid;
    place-items: center;
    min-height: 34px;
    padding: 0 8px;
    border: 1px solid #dce9e0;
    border-radius: 8px;
    background: #f7faf8;
    color: #246747;
    cursor: pointer;
}

.emoji-options {
    position: absolute;
    bottom: calc(100% + 6px);
    z-index: 8;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 2px;
    box-sizing: border-box;
    max-height: 180px;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: #9eb6a7 transparent;
    padding: 6px;
    border: 1px solid #dce9e0;
    border-radius: 10px;
    background: white;
    box-shadow: 0 6px 18px #16372930;
}

.emoji-options button {
    min-width: 0;
    background: transparent;
    border: 0;
    border-radius: 5px;
    padding: 3px 0;
    font-size: 18px;
    cursor: pointer;
}

.emoji-options button:hover,
.emoji-options button:focus-visible {
    background: #e8f4ec;
}
</style>
