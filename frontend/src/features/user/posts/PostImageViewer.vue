<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from '../../../components/Icon.vue'

const props = defineProps({
    images: { type: Array, required: true },
    index: { type: Number, required: true },
})
const emit = defineEmits(['close', 'update:index'])
const closeButton = ref(null)
const imageStage = ref(null)
const imageFrame = ref(null)
let opener
const imageScale = ref(1)
const imageOffset = ref({ x: 0, y: 0 })
let pinchDistance = 0
let pinchScale = 1
const drag = ref(null)

watch(() => props.index, () => {
    imageScale.value = 1
    imageOffset.value = { x: 0, y: 0 }
    pinchDistance = 0
    drag.value = null
})

function setImageScale(scale, anchorX = 0, anchorY = 0) {
    const nextScale = Math.min(4, Math.max(0.5, scale))
    const previousScale = imageScale.value
    if (nextScale === previousScale) return

    const ratio = nextScale / previousScale
    const { x, y } = imageOffset.value
    const { limitX, limitY } = getPanLimits(nextScale)
    imageOffset.value = {
        x: clampOffset(anchorX + (x - anchorX) * ratio, limitX),
        y: clampOffset(anchorY + (y - anchorY) * ratio, limitY),
    }
    imageScale.value = nextScale
}

function getPanLimits(scale) {
    const frame = imageFrame.value.getBoundingClientRect()
    const stage = imageStage.value.getBoundingClientRect()
    return {
        limitX: Math.max(0, (frame.width * scale - stage.width) / 2),
        limitY: Math.max(0, (frame.height * scale - stage.height) / 2),
    }
}

function clampOffset(value, limit) {
    return Math.max(-limit, Math.min(limit, value))
}

function startDrag(event) {
    if (imageScale.value <= 1 || !event.isPrimary || event.button !== 0) return
    const { limitX, limitY } = getPanLimits(imageScale.value)
    if (!limitX && !limitY) return
    drag.value = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        offset: imageOffset.value,
        limitX,
        limitY,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
}

function dragImage(event) {
    const start = drag.value
    if (!start || start.id !== event.pointerId) return
    imageOffset.value = {
        x: clampOffset(start.offset.x + event.clientX - start.x, start.limitX),
        y: clampOffset(start.offset.y + event.clientY - start.y, start.limitY),
    }
}

function stopDrag(event) {
    if (drag.value?.id === event.pointerId) drag.value = null
}

function zoomWithWheel(event, overImage = false) {
    drag.value = null
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1
    const frame = imageFrame.value.getBoundingClientRect()
    if (!frame.width || !frame.height) return

    const nextScale = imageScale.value * Math.exp(-event.deltaY * units * 0.002)
    if (event.deltaY < 0) {
        const stage = imageStage.value.getBoundingClientRect()
        const fillScale = Math.max(stage.width / frame.width, stage.height / frame.height)
        const centeredLimit = Math.min(2, fillScale)
        if (imageScale.value < centeredLimit) {
            setImageScale(Math.min(nextScale, centeredLimit))
        }
        if (!overImage || nextScale <= centeredLimit) return
    }

    const anchorX = overImage ? event.clientX - (frame.left + frame.width / 2) : 0
    const anchorY = overImage ? event.clientY - (frame.top + frame.height / 2) : 0
    setImageScale(nextScale, anchorX, anchorY)
}

function updatePinch(event) {
    const [first, second] = event.touches
    if (!second) return
    drag.value = null
    const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
    if (!distance) return
    if (!pinchDistance) {
        pinchDistance = distance
        pinchScale = imageScale.value
    }
    setImageScale(pinchScale * distance / pinchDistance)
}

function endPinch() {
    pinchDistance = 0
}

function move(offset) {
    const total = props.images.length
    if (total > 1) emit('update:index', (props.index + offset + total) % total)
}

function onKeydown(event) {
    if (!['Escape', 'ArrowLeft', 'ArrowRight', '+', '=', '-'].includes(event.key)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.key === 'Escape') emit('close')
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') move(event.key === 'ArrowLeft' ? -1 : 1)
    else setImageScale(imageScale.value * (event.key === '-' ? 1 / 1.2 : 1.2))
}

onMounted(async () => {
    opener = document.activeElement
    window.addEventListener('keydown', onKeydown, true)
    await nextTick()
    closeButton.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown, true)
    if (opener?.isConnected) opener.focus({ preventScroll: true })
})
</script>

<template>
    <Teleport to="body">
        <div class="photo-viewer" role="dialog" aria-modal="true" aria-label="Xem ảnh" @click.self="emit('close')"
            @wheel.prevent="zoomWithWheel($event)">
            <div ref="imageStage" class="photo-viewer-stage" @click.self="emit('close')" @touchstart="updatePinch"
                @touchmove="updatePinch" @touchend="endPinch" @touchcancel="endPinch">
                <div ref="imageFrame" class="photo-viewer-frame" @click.self="emit('close')">
                    <img class="photo-viewer-image" :class="{ 'can-drag': imageScale > 1, 'is-dragging': drag }"
                        @wheel.prevent.stop="zoomWithWheel($event, true)" @pointerdown="startDrag"
                        @pointermove="dragImage" @pointerup="stopDrag" @pointercancel="stopDrag"
                        @lostpointercapture="stopDrag" :src="images[index]" :alt="`Ảnh ${index + 1}`"
                        :style="{ transform: `translate(${imageOffset.x}px, ${imageOffset.y}px) scale(${imageScale})` }"
                        draggable="false" />
                </div>
            </div>
            <button ref="closeButton" class="photo-viewer-close" type="button" aria-label="Đóng ảnh"
                @click="emit('close')">
                <Icon name="close" :size="20" />
            </button>
            <template v-if="images.length > 1">
                <div class="photo-viewer-nav">
                    <button type="button" aria-label="Ảnh trước" @click="move(-1)">
                        <Icon name="chevron" :size="22" class="photo-viewer-previous" />
                    </button>
                    <span aria-live="polite">{{ index + 1 }} / {{ images.length }}</span>
                    <button type="button" aria-label="Ảnh tiếp theo" @click="move(1)">
                        <Icon name="chevron" :size="22" />
                    </button>
                </div>
            </template>
        </div>
    </Teleport>
</template>

<style scoped>
.photo-viewer {
    --viewer-button-size: 44px;
    --viewer-top: max(8px, env(safe-area-inset-top));
    --viewer-bottom: max(8px, env(safe-area-inset-bottom));
    --viewer-left: max(12px, env(safe-area-inset-left));
    --viewer-right: max(12px, env(safe-area-inset-right));
    position: fixed;
    inset: 0;
    z-index: 9999;
    overflow: hidden;
    background: #0f172aeb;
}

.photo-viewer-stage {
    position: absolute;
    inset: calc(var(--viewer-top) + var(--viewer-button-size) + 8px) var(--viewer-right) calc(var(--viewer-bottom) + var(--viewer-button-size) + 8px) var(--viewer-left);
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    overflow: hidden;
    touch-action: none;
    container-type: size;
}

.photo-viewer-image {
    display: block;
    width: auto;
    height: auto;
    max-width: min(1100px, 92cqw);
    max-height: 100cqh;
    object-fit: contain;
    transform-origin: center;
}

.photo-viewer-image.can-drag {
    cursor: grab;
    user-select: none;
}

.photo-viewer-image.is-dragging {
    cursor: grabbing;
}

.photo-viewer button {
    appearance: none;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: var(--viewer-button-size);
    height: var(--viewer-button-size);
    min-width: var(--viewer-button-size);
    min-height: var(--viewer-button-size);
    margin: 0;
    padding: 0;
    border: 1px solid #ffffff66;
    border-radius: 50%;
    background: #172c29;
    color: #fff;
    cursor: pointer;
    touch-action: manipulation;
}

.photo-viewer button:hover {
    background: #235243;
}

.photo-viewer button:focus-visible {
    outline: 2px solid #e7fff4;
    outline-offset: -4px;
}

.photo-viewer-close {
    position: absolute;
    top: var(--viewer-top);
    right: var(--viewer-right);
}

.photo-viewer-nav {
    position: absolute;
    bottom: var(--viewer-bottom);
    left: 50%;
    translate: -50% 0;
    display: grid;
    grid-template-columns: var(--viewer-button-size) 64px var(--viewer-button-size);
    align-items: center;
    gap: 15px;
    color: #fff;
    font-variant-numeric: tabular-nums;
}

.photo-viewer-nav span {
    width: 64px;
    text-align: center;
    white-space: nowrap;
}

.photo-viewer-previous {
    rotate: 180deg;
}

.photo-viewer button>svg {
    display: block;
    margin: 0;
}
</style>
