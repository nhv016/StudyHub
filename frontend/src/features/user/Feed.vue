<!-- src/features/user/Feed.vue -->
<script setup>
import SortDropdown from './SortDropdown.vue'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from '../../components/Icon.vue'
import PostCard from './posts/PostCard.vue'

const props = defineProps({
  searchQuery: String,
  user: { type: Object, default: null },
  categories: { type: Array, required: true },
  activeCategory: { type: String, required: true },
  posts: { type: Array, required: true },
  apiAvailable: { type: Boolean, default: false },
  liked: { type: Array, required: true },
  saved: { type: Array, required: true },
  sortBy: { type: String, default: 'newest' },
  isPendingView: { type: Boolean, default: false },
})

const emit = defineEmits([
  'open-ai', 'set-category', 'sort', 'like', 'save',
  'clear-filters', 'load-more', 'toast', 'select-post',
  'delete-post', 'report-post', 'edit-post', 'post-history', 'create-post', 'select-tag',
])

// ==========================================
// 1. SẮP XẾP BẢNG TIN & THANH GHIM (STICKY)
// ==========================================
const sortOptions = {
  newest: 'Mới nhất',
  oldest: 'Cũ nhất',
  popular: 'Nhiều lượt thích',
  comments: 'Nhiều bình luận',
}

const stickySentinelRef = ref(null)
const isFilterStuck = ref(false)
let stickyObserver = null

// Kiểm tra chính xác thanh danh mục có đang ở trạng thái ghim hay không
function isBarCurrentlyStuck() {
  const sentinel = stickySentinelRef.value
  if (!sentinel) return isFilterStuck.value
  return sentinel.getBoundingClientRect().top < 77
}

// ==========================================
// 2. TRƯỢT DANH MỤC (KÉO NHANH + QUÁN TÍNH + CĂN GIỮA + NHẢY ĐẦU/CUỐI)
// ==========================================
const stripRef = ref(null)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)

let isDown = false
let startX = 0
let initialScroll = 0
let hasMoved = false

const DRAG_SPEED = 2.0
let velocity = 0
let lastX = 0
let lastTime = 0
let momentumId = null
let scrollAnimId = null

function stopMomentum() {
  if (momentumId) {
    cancelAnimationFrame(momentumId)
    momentumId = null
  }
}

function stopScrollAnim() {
  if (scrollAnimId) {
    cancelAnimationFrame(scrollAnimId)
    scrollAnimId = null
  }
}

function updateStripScrollEdges() {
  const el = stripRef.value
  if (!el) return
  canScrollLeft.value = el.scrollLeft > 2
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}

// Cuộn tốc độ cao (210-260ms) với easeOutCubic
function animateScrollTo(getTarget, duration = 220) {
  stopMomentum()
  stopScrollAnim()
  const el = stripRef.value
  if (!el) return

  const initialTarget = typeof getTarget === 'function' ? getTarget(el) : getTarget
  if (duration <= 0) {
    el.scrollLeft = initialTarget
    updateStripScrollEdges()
    return
  }

  const startLeft = el.scrollLeft
  const startTime = performance.now()

  function step(now) {
    const container = stripRef.value
    if (!container) return
    const progress = Math.min(1, (now - startTime) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    const target = typeof getTarget === 'function' ? getTarget(container) : getTarget
    container.scrollLeft = startLeft + (target - startLeft) * eased

    if (progress < 1) {
      scrollAnimId = requestAnimationFrame(step)
    } else {
      scrollAnimId = null
      updateStripScrollEdges()
    }
  }

  scrollAnimId = requestAnimationFrame(step)
}

function scrollToStart() {
  animateScrollTo(0, 210)
}

function scrollToEnd() {
  animateScrollTo((el) => Math.max(0, el.scrollWidth - el.clientWidth), 210)
}

// Cuộn danh mục đang chọn vào giữa (không chạy khi đang ở thanh ghim thu gọn)
function scrollActiveChipToCenter(duration = 260) {
  if (isBarCurrentlyStuck()) return
  const el = stripRef.value
  if (!el || !el.querySelector('button.active-chip')) return

  animateScrollTo((container) => {
    const activeEl = container.querySelector('button.active-chip')
    if (!activeEl) return container.scrollLeft
    const chipCenter = activeEl.offsetLeft + activeEl.offsetWidth / 2
    const targetLeft = chipCenter - container.clientWidth / 2
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth)
    return Math.max(0, Math.min(maxScroll, targetLeft))
  }, duration)
}

function handleWheelScroll(e) {
  if (e.deltaY !== 0 && stripRef.value) {
    e.preventDefault()
    stopMomentum()
    stopScrollAnim()
    stripRef.value.scrollLeft += e.deltaY * 1.6
  }
}

function onMouseDown(e) {
  if (!stripRef.value) return
  stopMomentum()
  stopScrollAnim()
  isDown = true
  hasMoved = false
  startX = e.pageX
  lastX = e.pageX
  lastTime = performance.now()
  velocity = 0
  initialScroll = stripRef.value.scrollLeft
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
}

function onMouseMove(e) {
  if (!isDown || !stripRef.value) return
  const now = performance.now()
  const deltaX = e.pageX - startX
  if (Math.abs(deltaX) > 4) hasMoved = true

  stripRef.value.scrollLeft = initialScroll - deltaX * DRAG_SPEED

  const dt = Math.max(1, now - lastTime)
  velocity = ((e.pageX - lastX) * DRAG_SPEED) / dt
  lastX = e.pageX
  lastTime = now
}

function onMouseUp() {
  if (!isDown) return
  isDown = false
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)

  let speed = velocity * 16
  function step() {
    if (Math.abs(speed) < 0.4 || !stripRef.value) return
    stripRef.value.scrollLeft -= speed
    speed *= 0.92
    momentumId = requestAnimationFrame(step)
  }
  if (Math.abs(speed) > 1.2) {
    momentumId = requestAnimationFrame(step)
  }
}

function handleCategoryClick(category) {
  if (hasMoved) return
  emit('set-category', category)
}

watch(() => props.activeCategory, async (category) => {
  const alreadyAtEnd = !canScrollRight.value && category === props.categories.at(-1)
  await nextTick()

  if (alreadyAtEnd) {
    // Giữ mép cuối khi kiểu chữ của mục được chọn làm đổi chiều rộng.
    animateScrollTo((el) => el.scrollWidth - el.clientWidth, 0)
    return
  }

  scrollActiveChipToCenter(260)
})

watch(() => props.categories, async () => {
  await nextTick()
  updateStripScrollEdges()
  scrollActiveChipToCenter(0)
})

watch(isFilterStuck, async () => {
  await nextTick()
  updateStripScrollEdges()
})

// ==========================================
// LIFECYCLE
// ==========================================
onMounted(() => {
  nextTick(() => {
    updateStripScrollEdges()
    scrollActiveChipToCenter(0)
  })

  window.addEventListener('resize', updateStripScrollEdges)

  if (stickySentinelRef.value && typeof IntersectionObserver !== 'undefined') {
    stickyObserver = new IntersectionObserver(
      ([entry]) => {
        isFilterStuck.value = !entry.isIntersecting && entry.boundingClientRect.top < 80
      },
      { rootMargin: '-77px 0px 0px 0px', threshold: 0 }
    )
    stickyObserver.observe(stickySentinelRef.value)
  }
})

onBeforeUnmount(() => {
  stopMomentum()
  stopScrollAnim()
  if (stickyObserver) stickyObserver.disconnect()
  window.removeEventListener('resize', updateStripScrollEdges)
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
})
</script>

<template>
  <!-- 1. TIÊU ĐỀ BẢNG TIN & SẮP XẾP -->
  <div class="feed-heading">
    <div>
      <h2>{{ isPendingView ? 'Bài viết đang chờ duyệt' : 'Khám phá cộng đồng' }} ({{
        posts.length.toLocaleString('vi-VN') }} bài)</h2>
    </div>

    <SortDropdown v-if="!isFilterStuck" :model-value="sortBy" :options="sortOptions"
      @update:model-value="emit('sort', $event)" />
  </div>

  <!-- Điểm mốc phát hiện cuộn qua -->
  <div ref="stickySentinelRef" class="sticky-sentinel" aria-hidden="true"></div>

  <!-- 2. DẢI DANH MỤC (Mờ 2 mép + nhảy đầu/cuối + thu gọn thanh ghim khi cuộn) -->
  <div class="sticky-filter-bar" :class="{ 'is-stuck': isFilterStuck }">
    <div class="category-strip-wrap">
      <button v-if="canScrollLeft" type="button" class="strip-jump-btn left" title="Về đầu danh sách"
        aria-label="Về đầu danh sách" @mousedown.stop @click="scrollToStart">
        <Icon name="chevrons-left" :size="15" />
      </button>

      <div ref="stripRef" class="category-strip" :class="{
        'fade-left': canScrollLeft,
        'fade-right': canScrollRight
      }" @scroll="updateStripScrollEdges" @wheel="handleWheelScroll" @mousedown="onMouseDown">
        <button v-for="category in categories" :key="category" type="button"
          :class="{ 'active-chip': activeCategory === category }" @click="handleCategoryClick(category)">
          {{ category }}
        </button>
      </div>

      <button v-if="canScrollRight" type="button" class="strip-jump-btn right" title="Tới cuối danh sách"
        aria-label="Tới cuối danh sách" @mousedown.stop @click="scrollToEnd">
        <Icon name="chevrons-right" :size="15" />
      </button>
    </div>

    <div v-if="isFilterStuck" class="sticky-bar-right">
      <SortDropdown :model-value="sortBy" :options="sortOptions" class="sticky-sort"
        @update:model-value="emit('sort', $event)" />

      <button type="button" class="sticky-create-btn" title="Đăng bài mới" @click="emit('create-post')">
        <Icon name="plus" :size="14" />
        <span>Đăng bài</span>
      </button>
    </div>
  </div>

  <!-- 3. DANH SÁCH BÀI VIẾT -->
  <section class="feed-list" aria-label="Bảng tin">
    <div v-if="posts.length" :key="`${activeCategory}-${isPendingView}-${sortBy}`" class="feed-transition-group">
      <PostCard v-for="post in posts" :key="post.id" :post="post" :user="user" :search-query="searchQuery"
        :liked="liked" :saved="saved" @select="emit('select-post', $event)" @like="emit('like', $event)"
        @save="emit('save', $event)" @delete="emit('delete-post', $event)" @report="emit('report-post', $event)"
        @edit="emit('edit-post', $event)" @history="emit('post-history', $event)"
        @select-tag="emit('select-tag', $event)" @toast="emit('toast', $event)" />
    </div>

    <div v-else class="empty-state">
      <Icon name="search" :size="30" class="feed-empty-icon" />
      <h3>Chưa tìm thấy nội dung phù hợp</h3>
      <p>Thử từ khóa khác hoặc chọn một chủ đề khác nhé.</p>
      <button type="button" @click="emit('clear-filters')">Xóa bộ lọc</button>
    </div>
  </section>

  <button type="button" class="load-more" @click="emit('load-more')">
    Bạn đã cập nhật đến đây rồi!
  </button>
</template>

<style scoped>
.feed-list .empty-state {
  padding: 30px 16px;
  color: #53675b;
}

.feed-empty-icon {
  color: #28764f;
  vertical-align: middle;
}

.empty-state h3 {
  margin: 12px 0 6px;
  font-size: 16px;
}

.empty-state p {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}

.empty-state button {
  min-height: 36px;
  margin-top: 14px;
  padding: 7px 13px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
}

.empty-state button:hover {
  background: #dceee2;
}

.load-more {
  margin: 14px auto 0;
  color: #53675b;
  font-size: 13px;
  font-weight: 500;
}


/* ======================================================== */
/* SẮP XẾP BẢNG TIN */
/* ======================================================== */
/* ======================================================== */
/* THANH LỌC GHIM MỎNG + MỜ 2 MÉP + NHẢY ĐẦU/CUỐI */
/* ======================================================== */
.sticky-sentinel {
  height: 1px;
  width: 100%;
  pointer-events: none;
}

.sticky-filter-bar {
  position: sticky;
  top: 76px;
  z-index: 15;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
  margin-bottom: 14px;
  transition: background-color 0.2s ease, box-shadow 0.2s ease, padding 0.2s ease;
}

.sticky-filter-bar.is-stuck {
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(10px);
  padding: 6px 12px;
  margin-left: -12px;
  margin-right: -12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);
}

.category-strip-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}

.strip-jump-btn {
  flex-shrink: 0;
  width: 40px;
  height: 34px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  display: grid;
  place-items: center;
  padding: 0;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, border-radius 0.15s ease;
}

.strip-jump-btn.left {
  border-radius: 10px 0 0 10px;
  -webkit-mask-image: linear-gradient(to right, #000 0%, #000 58%, transparent 100%);
  mask-image: linear-gradient(to right, #000 0%, #000 58%, transparent 100%);
}

.strip-jump-btn.right {
  border-radius: 0 10px 10px 0;
  -webkit-mask-image: linear-gradient(to left, #000 0%, #000 58%, transparent 100%);
  mask-image: linear-gradient(to left, #000 0%, #000 58%, transparent 100%);
}

.strip-jump-btn:hover {
  border-color: #10b981;
  background: #ecfdf5;
  color: #059669;
  -webkit-mask-image: none;
  mask-image: none;
}

.category-strip {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex !important;
  gap: 8px !important;
  overflow-x: auto !important;
  padding: 5px 4px !important;
  margin-bottom: 0 !important;
  scroll-behavior: auto !important;
  cursor: grab !important;
  user-select: none !important;
  -webkit-overflow-scrolling: touch !important;
  scrollbar-width: none !important;
}

.category-strip:active {
  cursor: grabbing !important;
}

.category-strip::-webkit-scrollbar {
  height: 3px !important;
  display: block !important;
}

.category-strip::-webkit-scrollbar-track {
  background: transparent !important;
}

.category-strip::-webkit-scrollbar-thumb {
  background: transparent !important;
  border-radius: 10px !important;
}

.category-strip:hover::-webkit-scrollbar-thumb {
  background: #cbd5e1 !important;
}

.category-strip.fade-right {
  -webkit-mask-image: linear-gradient(to right, #000 0%, #000 calc(100% - 44px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0%, #000 calc(100% - 44px), transparent 100%);
}

.category-strip.fade-left {
  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 44px, #000 100%);
  mask-image: linear-gradient(to right, transparent 0%, #000 44px, #000 100%);
}

.category-strip.fade-left.fade-right {
  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 44px, #000 calc(100% - 44px), transparent 100%);
  mask-image: linear-gradient(to right, transparent 0%, #000 44px, #000 calc(100% - 44px), transparent 100%);
}

.category-strip button {
  white-space: nowrap !important;
  height: 34px !important;
  padding: 0 14px !important;
  border: 1.5px solid #e2e8f0 !important;
  background: #ffffff !important;
  color: #475569 !important;
  border-radius: 10px !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  cursor: pointer !important;
  transition: background-color .2s ease, border-color .2s ease, color .2s ease, box-shadow .2s ease, transform .2s ease !important;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
  display: inline-flex !important;
  align-items: center !important;
}

.category-strip button:hover {
  background: #f8fafc !important;
  border-color: #cbd5e1 !important;
  color: #0f172a !important;
  transform: translateY(-1px) !important;
}

.category-strip button:active {
  transform: scale(0.96) !important;
}

.category-strip button.active-chip {
  background: #ecfdf5 !important;
  border-color: #10b981 !important;
  color: #059669 !important;
  font-weight: 700 !important;
  box-shadow: 0 3px 8px rgba(16, 185, 129, 0.18) !important;
}

.sticky-bar-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.sticky-sort {
  --sort-height: 34px;
  --sort-padding: 12px;
}

.sticky-create-btn {
  height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  background: #25875b;
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(37, 135, 91, 0.25);
  transition: all 0.15s ease;
}

.sticky-create-btn:hover {
  background: #176c46;
}

/* ======================================================== */
/* HIỆU ỨNG CHUYỂN DANH SÁCH BÀI VIẾT */
/* ======================================================== */
.feed-transition-group {
  display: grid;
  gap: 11px;
  animation: feedEnter 0.18s ease-out;
}

@keyframes feedEnter {
  from {
    opacity: 0;
    transform: translateY(5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>