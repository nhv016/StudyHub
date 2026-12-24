<script setup>
import { computed, ref } from 'vue'
import Icon from '../../../components/Icon.vue'
import PostImageViewer from './PostImageViewer.vue'

const props = defineProps({
    imageUrls: { type: Array, required: true },
    title: { type: String, required: true },
    detail: Boolean,
    snapshot: Boolean,
    removable: Boolean,
    removeDisabled: Boolean,
    compact: Boolean,
})

const emit = defineEmits(['remove'])
const activeImage = ref(null)
const previewImages = computed(() => props.snapshot || props.removable ? props.imageUrls : props.imageUrls.slice(0, 3))
const columns = computed(() => {
    const count = previewImages.value.length
    if (!props.removable || count <= 3) return count
    return count === 4 ? 2 : Math.ceil(count / 2)
})
</script>

<template>
    <div class="post-image-grid" :style="{ '--preview-count': columns }"
        :class="{ 'has-multiple-images': imageUrls.length > 1, 'is-detail': detail, 'is-removable': removable, 'is-compact': compact }">
        <div v-for="(url, index) in previewImages" :key="url + index" class="post-image-cell">
            <component :is="snapshot ? 'div' : 'button'" :type="snapshot ? undefined : 'button'" class="post-image-wrap"
                :aria-label="`Xem ảnh ${index + 1}`" @click.stop="!snapshot && (activeImage = index)">
                <img :src="url" :alt="`Ảnh ${index + 1} · ${title}`" class="post-feed-image"
                    :loading="removable ? 'eager' : 'lazy'" />
                <span v-if="!snapshot && !removable && index === 2 && imageUrls.length > 3" class="post-image-more"
                    aria-hidden="true">+{{ imageUrls.length - 3 }}</span>
            </component>
            <button v-if="removable" type="button" class="image-close-x" :disabled="removeDisabled"
                :aria-label="`Xóa ảnh ${index + 1}`" @click.stop="emit('remove', index)">
                <Icon name="close" :size="14" />
            </button>
        </div>
    </div>
    <PostImageViewer v-if="activeImage !== null" v-model:index="activeImage" :images="imageUrls"
        @close="activeImage = null" />
</template>

<style scoped>
.post-image-grid {
    display: grid;
    margin-block: var(--post-media-margin, 10px) 6px;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
}

.post-image-grid.is-detail {
    --post-media-margin: 12px;
}

.post-image-grid.has-multiple-images {
    grid-template-columns: repeat(var(--preview-count), minmax(0, 1fr));
}

.post-image-grid .post-image-wrap {
    min-width: 0;
    padding: 0;
}

.post-image-more {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: #0f172a88;
    color: #fff;
    font-size: 22px;
    font-weight: 700;
}

.has-multiple-images .post-image-wrap {
    position: relative;
    aspect-ratio: 1;
    width: 100%;
    height: auto;
}

.has-multiple-images .post-feed-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.post-image-wrap {
    display: block;
    width: 100%;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid #edf0ed;
    background: #f1f5f9;
    cursor: zoom-in;
}

.post-feed-image {
    display: block;
    width: 100%;
    height: auto;
    max-height: 380px;
    object-fit: contain;
}

.post-image-cell {
    min-width: 0;
    position: relative;
}

.is-removable:not(.has-multiple-images) .post-feed-image {
    max-height: 280px;
}

.is-compact {
    --compact-width: 104px;
    --compact-height: 84px;
    grid-template-columns: repeat(var(--preview-count), minmax(0, var(--compact-width)));
    width: fit-content;
    max-width: 100%;
    justify-content: start;
}

.is-compact:not(.is-removable) {
    --compact-width: 240px;
    --compact-height: auto;
}

.is-compact:not(.is-removable) .post-feed-image {
    aspect-ratio: 5 / 4;
}

.is-compact .post-feed-image {
    width: var(--compact-width);
    max-width: 100%;
    height: var(--compact-height);
    object-fit: cover;
}

.image-close-x {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid #ffffff73;
    background: #0f172ab8;
    color: white;
    display: grid;
    place-items: center;
    cursor: pointer;
    padding: 0;
    transition: background .15s ease, transform .15s ease;
}

.image-close-x:hover:enabled {
    background: #dc2626;
    transform: scale(1.06);
}

.image-close-x:disabled {
    cursor: default;
    opacity: .6;
}
</style>
