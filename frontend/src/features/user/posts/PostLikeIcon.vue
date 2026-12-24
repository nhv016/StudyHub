<script setup>
import Icon from '../../../components/Icon.vue'

defineProps({
    liked: Boolean,
    size: { type: Number, default: 20 },
    count: { type: Number, default: 0 },
})
</script>

<template>
    <span :key="count" class="like-heart" :class="{ 'is-bursting': count > 0, 'is-filled': liked }"
        :style="{ '--heart-size': size + 'px' }" aria-hidden="true">
        <Icon name="heart" :size="size" />
        <span v-if="count" class="like-heart-burst">
            <i v-for="particle in 7" :key="particle" :style="{ '--angle': `${particle * 51 - 18}deg` }"></i>
        </span>
    </span>
</template>

<style scoped>
.like-heart {
    position: relative;
    display: grid;
    place-items: center;
    flex: 0 0 var(--heart-size);
    width: var(--heart-size);
    height: var(--heart-size);
}

.like-heart>svg {
    stroke-width: 2;
}

.like-heart.is-filled>svg {
    fill: currentColor;
}

.like-heart-burst {
    display: none;
}

@media (prefers-reduced-motion: no-preference) {
    .like-heart.is-bursting>svg {
        transform-origin: center;
        animation: like-heart-pop 520ms both;
    }

    .like-heart-burst {
        position: absolute;
        inset: 0;
        display: block;
        pointer-events: none;
    }

    .like-heart-burst::before {
        position: absolute;
        inset: 0;
        border: 2px solid #f78aa6;
        border-radius: 50%;
        content: '';
        animation: like-heart-ring 520ms ease-out both;
    }

    .like-heart-burst i {
        position: absolute;
        top: calc(50% - 2.5px);
        left: calc(50% - 2.5px);
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: #f44f83;
        animation: like-heart-particle 570ms ease-out both;
    }

    .like-heart-burst i:nth-child(even) {
        background: #ff9caa;
    }
}

@keyframes like-heart-pop {
    0% {
        transform: scale(.82);
    }

    36% {
        transform: scale(1.55) rotate(-9deg);
        color: #e93c73;
        fill: currentColor;
    }

    68% {
        transform: scale(.93);
        color: #e93c73;
    }

    100% {
        transform: scale(1);
    }
}

@keyframes like-heart-ring {
    from {
        transform: scale(.65);
        opacity: .9;
    }

    to {
        transform: scale(2.15);
        opacity: 0;
    }
}

@keyframes like-heart-particle {
    0% {
        transform: rotate(var(--angle)) translateX(7px) scale(.4);
        opacity: 0;
    }

    24% {
        opacity: 1;
    }

    100% {
        transform: rotate(var(--angle)) translateX(27px) scale(.35);
        opacity: 0;
    }
}


@media (prefers-reduced-motion: reduce) {
    .like-heart.is-bursting>svg {
        animation: like-heart-highlight 420ms ease-out;
    }
}

@keyframes like-heart-highlight {
    from {
        color: #e93c73;
        fill: currentColor;
    }

    to {
        color: inherit;
    }
}
</style>
