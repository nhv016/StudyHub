<!-- src/features/user/HeroBanner.vue -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from '../../components/Icon.vue'
import { saveAccount } from '../../api/account.js'
import { bannerStorageKey, isBannerVisible } from '../../utils/bannerVisibility.js'
import bannerAi from '../../assets/banner-ai.jpg'
import bannerDocs from '../../assets/banner-docs.jpg'
import bannerCommunity from '../../assets/banner-community.jpg'

const props = defineProps({
    user: { type: Object, default: null },
})

const emit = defineEmits(['open-ai', 'open-docs', 'open-community', 'toast', 'update:user'])

// 1. Ẩn/Hiện Banner theo tài khoản
const showBanner = ref(true)
const isDismissDialogOpen = ref(false)

const storageKey = computed(() => bannerStorageKey(props.user?.id || props.user?._id))

function checkBannerState() {
    showBanner.value = isBannerVisible(storageKey.value, props.user?.showBanner)
}

function handleOpenDismissDialog() {
    isDismissDialogOpen.value = true
}

async function confirmDismiss() {
    const key = storageKey.value
    isDismissDialogOpen.value = false
    try {
        if (props.user) emit('update:user', await saveAccount({ showBanner: false }))
        else localStorage.setItem(key, 'true')
        if (key !== storageKey.value) return
        showBanner.value = false
        emit('toast', 'Đã ẩn phần giới thiệu.')
    } catch (error) {
        emit('toast', error.message)
    }
}

watch([storageKey, () => props.user?.showBanner], checkBannerState)

// 2. Slider Carousel
const currentSlideIndex = ref(0)
let autoPlayTimer = null

const slides = [
    {
        id: 1,
        tag: 'TRỢ LÝ HỌC TẬP AI',
        tagIcon: 'spark',
        title: 'Học thông minh hơn.<br /><em>Tiến xa hơn.</em>',
        desc: 'Tự động tóm tắt tài liệu, giải đáp kiến thức và tạo câu hỏi ôn thi trắc nghiệm chỉ trong vài giây.',
        btnText: 'Khám phá AI',
        btnAction: 'ai',
        bgImage: bannerAi,
        overlay: 'linear-gradient(105deg, rgba(20, 83, 45, 0.94) 0%, rgba(22, 101, 52, 0.82) 48%, rgba(21, 128, 61, 0.4) 100%)'
    },
    {
        id: 2,
        tag: 'KHO TÀI LIỆU CTU 2026',
        tagIcon: 'book',
        title: 'Đề thi & Giáo trình.<br /><em>Đầy đủ các Khoa.</em>',
        desc: 'Hàng ngàn slide bài giảng, đề thi cuối kỳ và đồ án niên luận chia sẻ bởi sinh viên khóa trước.',
        btnText: 'Xem kho tài liệu',
        btnAction: 'docs',
        bgImage: bannerDocs,
        overlay: 'linear-gradient(105deg, rgba(30, 58, 138, 0.94) 0%, rgba(29, 78, 216, 0.82) 48%, rgba(37, 99, 235, 0.4) 100%)'
    },
    {
        id: 3,
        tag: 'CỘNG ĐỒNG SINH VIÊN CTU',
        tagIcon: 'users',
        title: 'Kết nối bạn học.<br /><em>Cùng nhau tiến bộ.</em>',
        desc: 'Trao đổi bài tập khó, tìm nhóm làm niên luận và chia sẻ kinh nghiệm học tập thực tế tại CTU.',
        btnText: 'Khám phá cộng đồng',
        btnAction: 'community',
        bgImage: bannerCommunity,
        overlay: 'linear-gradient(105deg, rgba(76, 29, 149, 0.94) 0%, rgba(109, 40, 217, 0.82) 48%, rgba(124, 58, 237, 0.4) 100%)'
    }
]

function nextSlide() {
    currentSlideIndex.value = (currentSlideIndex.value + 1) % slides.length
}

function prevSlide() {
    currentSlideIndex.value = (currentSlideIndex.value - 1 + slides.length) % slides.length
}

function goToSlide(index) {
    currentSlideIndex.value = index
    resetAutoPlay()
}

function startAutoPlay() {
    stopAutoPlay()
    autoPlayTimer = setInterval(nextSlide, 4500)
}

function stopAutoPlay() {
    if (autoPlayTimer) {
        clearInterval(autoPlayTimer)
        autoPlayTimer = null
    }
}

function resetAutoPlay() {
    stopAutoPlay()
    startAutoPlay()
}

function handleSlideClick(action) {
    if (hasSwipedSlide) return
    if (action === 'ai') emit('open-ai')
    else if (action === 'docs') emit('open-docs')
    else if (action === 'community') emit('open-community')
}

// 3. Quẹt chuột / vuốt tay
const isDraggingSlide = ref(false)
const dragOffset = ref(0)
let slideStartX = 0
let hasSwipedSlide = false

function onDragStart(clientX) {
    stopAutoPlay()
    isDraggingSlide.value = true
    hasSwipedSlide = false
    slideStartX = clientX
    dragOffset.value = 0

    window.addEventListener('mousemove', onCarouselMouseMove)
    window.addEventListener('mouseup', onCarouselMouseUp)
    window.addEventListener('touchmove', onCarouselTouchMove, { passive: true })
    window.addEventListener('touchend', onCarouselTouchEnd)
}

function onCarouselMouseDown(e) {
    if (e.target.closest('button, .carousel-dots')) return
    onDragStart(e.pageX)
}

function onCarouselTouchStart(e) {
    if (e.target.closest('button, .carousel-dots')) return
    if (e.touches && e.touches.length === 1) onDragStart(e.touches[0].clientX)
}

function onCarouselMouseMove(e) {
    if (!isDraggingSlide.value) return
    const diff = e.pageX - slideStartX
    dragOffset.value = diff
    if (Math.abs(diff) > 6) hasSwipedSlide = true
}

function onCarouselTouchMove(e) {
    if (!isDraggingSlide.value || !e.touches || !e.touches.length) return
    const diff = e.touches[0].clientX - slideStartX
    dragOffset.value = diff
    if (Math.abs(diff) > 6) hasSwipedSlide = true
}

function onDragFinish() {
    if (!isDraggingSlide.value) return
    isDraggingSlide.value = false

    const threshold = 45
    if (dragOffset.value < -threshold) nextSlide()
    else if (dragOffset.value > threshold) prevSlide()

    dragOffset.value = 0

    window.removeEventListener('mousemove', onCarouselMouseMove)
    window.removeEventListener('mouseup', onCarouselMouseUp)
    window.removeEventListener('touchmove', onCarouselTouchMove)
    window.removeEventListener('touchend', onCarouselTouchEnd)

    resetAutoPlay()
}

function onCarouselMouseUp() { onDragFinish() }
function onCarouselTouchEnd() { onDragFinish() }

onMounted(() => {
    checkBannerState()
    startAutoPlay()
})

onBeforeUnmount(() => {
    stopAutoPlay()
    window.removeEventListener('mousemove', onCarouselMouseMove)
    window.removeEventListener('mouseup', onCarouselMouseUp)
    window.removeEventListener('touchmove', onCarouselTouchMove)
    window.removeEventListener('touchend', onCarouselTouchEnd)
})
</script>

<template>
    <section v-if="showBanner" class="hero-carousel-wrapper" :class="{ 'is-grabbing': isDraggingSlide }"
        @mouseenter="stopAutoPlay" @mouseleave="startAutoPlay" @mousedown="onCarouselMouseDown"
        @touchstart.passive="onCarouselTouchStart">
        <button type="button" class="banner-close-btn" title="Ẩn phần giới thiệu này" @click="handleOpenDismissDialog">
            <Icon name="close" :size="14" />
        </button>

        <div class="carousel-track" :style="{
            transform: `translateX(calc(-${currentSlideIndex * 100}% + ${dragOffset}px))`,
            transition: isDraggingSlide ? 'none' : 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)'
        }">
            <div v-for="slide in slides" :key="slide.id" class="carousel-slide" :style="{
                backgroundImage: `${slide.overlay}, url('${slide.bgImage}')`
            }">
                <div class="hero-copy">
                    <span class="hero-kicker">
                        <Icon :name="slide.tagIcon" :size="14" /> {{ slide.tag }}
                    </span>
                    <h2 v-html="slide.title"></h2>
                    <p>{{ slide.desc }}</p>
                    <button type="button" @click="handleSlideClick(slide.btnAction)">
                        {{ slide.btnText }}
                        <Icon name="arrow" :size="14" />
                    </button>
                </div>
            </div>
        </div>

        <button type="button" class="carousel-arrow prev" title="Trang trước" @click="prevSlide">
            <Icon name="chevron" :size="16" style="transform: rotate(180deg);" />
        </button>

        <button type="button" class="carousel-arrow next" title="Trang tiếp theo" @click="nextSlide">
            <Icon name="chevron" :size="16" />
        </button>

        <div class="carousel-dots">
            <button v-for="(_, idx) in slides" :key="idx" type="button" class="carousel-dot"
                :class="{ active: currentSlideIndex === idx }" @click="goToSlide(idx)"></button>
        </div>
    </section>

    <!-- Hộp thoại xác nhận ẩn Banner -->
    <div v-if="isDismissDialogOpen" class="banner-dismiss-backdrop" @mousedown.self="isDismissDialogOpen = false">
        <div class="banner-dismiss-card">
            <div class="dismiss-card-head">
                <h3>Ẩn phần giới thiệu này?</h3>
                <p>Bạn vẫn có thể mở Trợ lý AI và Kho tài liệu bất cứ lúc nào ở menu bên trái và menu bên phải.</p>
            </div>

            <div class="banner-dismiss-actions">
                <button type="button" class="dismiss-btn-cancel" @click="isDismissDialogOpen = false">Hủy</button>
                <button type="button" class="primary-button dismiss-btn-confirm" @click="confirmDismiss">Ẩn
                    ngay</button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.hero-carousel-wrapper {
    position: relative;
    overflow: hidden;
    border-radius: 10px;
    margin-bottom: 16px;
    /* Cách gọn với box màu phía dưới */
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
    width: 100%;
    cursor: grab !important;
    user-select: none !important;
}

.hero-carousel-wrapper.is-grabbing {
    cursor: grabbing !important;
}

.hero-copy button,
.carousel-arrow,
.carousel-dot,
.banner-close-btn {
    cursor: pointer !important;
}

.banner-close-btn {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(4px);
    border: 1px solid rgba(255, 255, 255, 0.3);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 20;
    transition: all 0.2s ease;
    padding: 0;
}

.banner-close-btn:hover {
    background: rgba(0, 0, 0, 0.6);
    transform: scale(1.08);
}

.carousel-track {
    display: flex;
    width: 100%;
}

.carousel-slide {
    flex: 0 0 100%;
    width: 100%;
    min-height: 205px;
    position: relative;
    overflow: hidden;
    color: #ffffff;
    padding: 26px 34px;
    box-sizing: border-box;
    background-size: cover;
    background-position: center;
}

.hero-copy {
    position: relative;
    z-index: 2;
    max-width: 460px;
}

.hero-kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #a7f3d0;
    font-size: 11px;
    letter-spacing: 1px;
    font-weight: 800;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
}

.hero-copy h2 {
    margin: 10px 0 6px 0;
    font-size: 25px;
    letter-spacing: -0.5px;
    line-height: 1.25;
    color: #ffffff;
    font-weight: 800;
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.hero-copy h2 em {
    font-style: normal;
    color: #86efac;
}

.hero-copy p {
    max-width: 420px;
    color: rgba(255, 255, 255, 0.92);
    font-size: 13.5px;
    line-height: 1.55;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

.hero-copy button {
    margin: 0 0 12px 0;
    height: 35px;
    padding: 0 18px;
    border: none;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    font-weight: 700;
    background: #ffffff;
    color: #0f172a;
    transition: all 0.2s ease;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.hero-copy button:hover {
    transform: translateY(-1px);
    background: #f8fafc;
}

.carousel-arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.4);
    backdrop-filter: blur(4px);
    border: 1px solid rgba(255, 255, 255, 0.25);
    color: #ffffff;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    padding: 0 !important;
    line-height: 1 !important;
    z-index: 10;
    opacity: 0;
    transition: all 0.2s ease;
}

.carousel-arrow svg {
    display: block !important;
    flex-shrink: 0 !important;
}

.hero-carousel-wrapper:hover .carousel-arrow {
    opacity: 1;
}

.carousel-arrow:hover {
    background: rgba(0, 0, 0, 0.7);
    transform: translateY(-50%) scale(1.1);
}

.carousel-arrow.prev {
    left: 14px;
}

.carousel-arrow.next {
    right: 14px;
}

.carousel-dots {
    position: absolute;
    bottom: 14px;
    left: 34px;
    display: flex;
    gap: 6px;
    z-index: 10;
}

.carousel-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.4);
    border: none;
    transition: all 0.25s ease;
    padding: 0;
}

.carousel-dot.active {
    width: 24px;
    border-radius: 10px;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.banner-dismiss-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(3px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999;
    padding: 16px;
}

.banner-dismiss-card {
    background: #ffffff;
    border-radius: 14px;
    padding: 1.5rem;
    max-width: 380px;
    width: 100%;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
}

.dismiss-card-head h3 {
    margin: 0 0 6px 0;
    font-size: 16px;
    font-weight: 700;
    color: #1e293b;
}

.dismiss-card-head p {
    margin: 0;
    font-size: 13.5px;
    color: #64748b;
    line-height: 1.5;
}

.banner-dismiss-actions {
    margin-top: 20px;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 10px;
}

.dismiss-btn-cancel {
    background: transparent;
    border: none;
    font-size: 13.5px;
    color: #64748b;
    cursor: pointer;
    padding: 6px 14px;
    border-radius: 6px;
    font-weight: 600;
}

.dismiss-btn-cancel:hover {
    background: #f1f5f9;
    color: #1e293b;
}

.dismiss-btn-confirm {
    padding: 7px 16px;
    font-size: 13.5px;
    border-radius: 8px;
}
</style>