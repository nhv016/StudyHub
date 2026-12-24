<script setup>
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref, render, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Icon from '../../components/Icon.vue'
import BackNavButton from './BackNavButton.vue'
import MeetingDateTimePicker from './MeetingDateTimePicker.vue'
import BaseModal from '../../components/BaseModal.vue'
import { getToken, request } from '../../api/client.js'
import { initials } from '../../utils/formatters.js'

// leaflet-rotate patches the Leaflet instance exposed by the browser build.
globalThis.L = L
const rotationReady = import('leaflet-rotate')

const campusBearing = 0
const initialCenter = [10.0315, 105.7684]
const initialZoom = 16
const holdDuration = 500
const meetingHintDelay = 900
const holdTolerance = 8
const campusRoadPoint = [10.026, 105.7688]
const locationRetryDelay = 12_000
const initialPositionMaxAge = 10_000
const presenceRetryDelay = 1_500
const checkingAccuracyMessage = 'Vị trí hiện tại chưa đủ chính xác. Bản đồ đang thử định vị lại…'
const lowAccuracyMessage = 'Chưa xác định được vị trí đủ chính xác. Bản đồ đang tiếp tục dò.'
const outsidePositionMessage = 'Vị trí của bạn không nằm trong phạm vi Khu II – ĐHCT.'
const geolocationOptions = { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }
const locationDistanceFormat = new Intl.NumberFormat('vi-VN', {
    style: 'unit', unit: 'kilometer', maximumFractionDigits: 1,
})
const bearing = ref(campusBearing)
const mapReady = ref(false)
const minZoom = 15
const maxZoom = 19
const zoom = ref(initialZoom)

const props = defineProps({ userId: String, available: Boolean, active: { type: Boolean, default: true } })
const emit = defineEmits(['login', 'toast', 'sharing-change'])
const router = useRouter()
const canvas = ref(null)
const sharing = ref(false)
const stopping = ref(false)
const people = ref([])
const showOtherPeople = ref(true)
const clock = ref(Date.now())
const sharedLocation = shallowRef(null)
const myLocation = computed(() => {
    if (!sharing.value) return
    const location = sharedLocation.value
    if (location) return location.expiresAt > clock.value ? location : undefined
    return people.value.find((person) => person.id === props.userId)
})
const outsideLocation = shallowRef(null)
const panBounds = shallowRef(null)
const outsidePinPosition = computed(() => {
    const position = outsideLocation.value
    return position && panBounds.value?.contains(position) ? position : null
})
const outsideMapDistance = computed(() => outsideLocation.value && !outsidePinPosition.value
    ? locationDistanceFormat.format(outsideLocation.value.distanceTo(initialCenter) / 1_000)
    : '')
const meetings = ref([])
const showMeetings = ref(false)
const meetingListOpen = ref(false)
const meetingListButton = ref(null)
const meetingFilters = [
    { value: 'all', label: 'Tất cả', empty: 'Bạn chưa có điểm hẹn nào.' },
    { value: 'upcoming', label: 'Sắp tới', empty: 'Bạn chưa có điểm hẹn sắp tới.' },
    { value: 'past', label: 'Đã qua', empty: 'Bạn chưa có điểm hẹn đã qua.' },
]
const meetingFilter = ref('all')
const activeMeetingFilter = computed(() => meetingFilters.find(({ value }) => value === meetingFilter.value))
const filterMenuOpen = ref(false)
const meetingMenuId = ref(null)
const editingMeetingId = ref(null)
const upcomingMeetings = computed(() => meetings.value.filter((meeting) => Date.parse(meeting.startsAt) > clock.value))
const myMeetings = computed(() => {
    const filter = meetingFilter.value
    return meetings.value
        .filter((meeting) => {
            if (!meeting.mine) return false
            const upcoming = Date.parse(meeting.startsAt) > clock.value
            return filter === 'all' || (filter === 'upcoming' ? upcoming : !upcoming)
        })
        .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
})
const locationStatus = ref('')
const mapError = ref('')
for (const status of [locationStatus, mapError]) {
    watch(status, (message) => {
        if (message && message !== checkingAccuracyMessage) emit('toast', message)
    })
}
const meetingError = ref('')
const editing = ref(false)
const saving = ref(false)
const selectedPoint = ref(null)
const place = ref('')
const meetingPlaceInput = ref(null)
const meetingFormBody = ref(null)
const description = ref('')
const meetingDescriptionInput = ref(null)
watch([description, meetingDescriptionInput], () => {
    const field = meetingDescriptionInput.value
    if (!field || CSS.supports('field-sizing', 'content')) return
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`
}, { flush: 'post' })
const meetingDate = ref('')
const meetingHour = ref('')
const meetingMinute = ref('')
const vietnamOffset = 7 * 60 * 60_000
const todayInVietnam = computed(() => new Date(clock.value + vietnamOffset).toISOString().slice(0, 10))
const minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'))
const hours = minutes.slice(0, 24)
const earliest = computed(() => {
    const nextMinute = (Math.floor(clock.value / 60_000) + 1) * 60_000
    const value = new Date(nextMinute + vietnamOffset).toISOString()
    return { date: value.slice(0, 10), hour: value.slice(11, 13), minute: value.slice(14, 16) }
})
const availableHours = computed(() => hours.filter((hour) =>
    meetingDate.value > earliest.value.date || hour >= earliest.value.hour))
const availableMinutes = computed(() => minutes.filter((minute) =>
    meetingDate.value > earliest.value.date || meetingHour.value > earliest.value.hour || minute >= earliest.value.minute))
const maxPlaceLength = 100
const maxDescriptionLength = 400
const meetingTitle = computed(() => editingMeetingId.value ? 'Sửa điểm hẹn' : 'Tạo điểm hẹn')
const meetingStart = computed(() => Date.parse(
    `${meetingDate.value}T${meetingHour.value}:${meetingMinute.value}:00+07:00`,
))
const attemptedMeetingSave = ref(false)
const meetingFieldErrors = computed(() => ({
    place: !place.value.trim() ? 'Vui lòng nhập địa điểm.' : '',
    description: !description.value.trim() ? 'Vui lòng nhập nội dung điểm hẹn.' : '',
    time: !meetingDate.value || !meetingHour.value || !meetingMinute.value
        ? 'Vui lòng chọn ngày, giờ và phút hẹn.'
        : meetingStart.value > clock.value ? '' : 'Vui lòng chọn thời gian hẹn sau thời điểm hiện tại.',
}))
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})
const basemap = ref('street')
const alternateBasemap = computed(() => basemap.value === 'street' ? 'satellite' : 'street')
const basemapSwitchLabel = computed(() =>
    alternateBasemap.value === 'satellite' ? 'Chuyển sang ảnh vệ tinh' : 'Chuyển sang bản đồ đường phố')
const streetTiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const satelliteTiles = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const previewZoom = 16
const previewTile = L.CRS.EPSG3857.latLngToPoint(L.latLng(initialCenter), previewZoom).divideBy(256).floor()
const basemapPreview = computed(() => L.Util.template(
    alternateBasemap.value === 'satellite' ? satelliteTiles : streetTiles,
    { x: previewTile.x, y: previewTile.y, z: previewZoom },
))
const basemapLayers = {
    street: L.tileLayer(streetTiles, {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }),
    satellite: L.tileLayer(satelliteTiles, {
        maxZoom: 19,
        attribution: 'Ảnh: Esri, Maxar, Earthstar Geographics và cộng đồng người dùng GIS',
    }),
}

let map, avatars, meetingPins, chosenPin, poll, watchId
let sharingSession, pendingPosition, updateInFlight, positionFeedbackTimer
let presenceRetryTimer, lastDrawnOwnPosition
let latestPositionTimestamp = -Infinity
let positionVisible = false
const campusOutlineColor = '#267153'
let defaultBounds
let campusArea, campusRing, boundaryWarning, boundaryWarningTimer, warningPointerId
let press
let meetingHint, meetingHintTimer
let disposed = false
const dataRequest = new AbortController()

function rotateMap(value) {
    if (Number.isFinite(value)) map?.setBearing((value % 360 + 360) % 360)
}

function resetMapView() {
    if (!map) return
    rotateMap(campusBearing)
    if (defaultBounds) map.fitBounds(defaultBounds, { padding: [14, 14], animate: false })
    else map.setView(initialCenter, initialZoom, { animate: false })
}

function setBasemap(mode) {
    if (!map || mode === basemap.value) return
    map.removeLayer(basemapLayers[basemap.value])
    basemapLayers[mode].addTo(map)
    basemap.value = mode
}

function popup(title, detail) {
    const container = document.createElement('div')
    const heading = document.createElement('strong')
    heading.textContent = title
    container.append(heading)
    const body = document.createElement('div')
    body.textContent = detail
    container.append(body)
    return container
}

function markerIcon(text, kind) {
    const label = document.createElement('span')
    label.textContent = text
    return L.divIcon({ className: `campus-marker ${kind}`, html: label, iconSize: [34, 34] })
}

const pinMarkup = document.createElement('div')
render(h(Icon, { name: 'map-pin', size: 32 }), pinMarkup)
const meetingPinOptions = { html: pinMarkup.innerHTML, iconSize: [32, 32], iconAnchor: [16, 28], popupAnchor: [0, -28] }
render(null, pinMarkup)
const meetingIcon = L.divIcon({ ...meetingPinOptions, className: 'campus-meeting-pin' })
const draftIcon = L.divIcon({ ...meetingPinOptions, className: 'campus-meeting-pin is-draft' })

function drawPeople() {
    if (!props.active) return
    avatars.clearLayers()
    if (outsidePinPosition.value) {
        L.marker(outsidePinPosition.value, {
            icon: markerIcon('Bạn', 'campus-avatar-outside is-own-location avatar-purple'),
            title: 'Vị trí của bạn ngoài Khu II',
        })
            .bindPopup(popup('Vị trí của bạn ngoài Khu II', 'Vị trí này chỉ hiển thị cho bạn.'), { autoPan: false })
            .addTo(avatars)
        revealOwnPosition(outsidePinPosition.value)
        return
    }
    const own = myLocation.value
    if (!own) return
    const visiblePeople = showOtherPeople.value ? [own, ...people.value.filter((person) => person.id !== props.userId)] : [own]
    const grouped = new Map()
    for (const person of visiblePeople) {
        const key = `${person.lat},${person.lng}`
        const group = grouped.get(key) || []
        group.push(person)
        grouped.set(key, group)
    }
    for (const group of grouped.values()) {
        const [first] = group
        const names = group.map((person) => person.id === props.userId ? 'Bạn' : person.name).join(', ')
        const includesOwn = group.includes(own)
        const text = includesOwn ? 'Bạn' : group.length > 1 ? String(group.length) : initials(first.name)
        const kind = includesOwn ? 'campus-avatar is-own-location avatar-purple' : 'campus-avatar'
        L.marker([first.lat, first.lng], { icon: markerIcon(text, kind), title: names })
            .bindPopup(popup(names, 'Vị trí gần đúng')).addTo(avatars)
    }
    revealOwnPosition(own)
}

function revealOwnPosition({ lat, lng }) {
    if (!panBounds.value) return
    const position = [lat, lng]
    const visibleArea = L.bounds([24, 48], map.getSize().subtract([64, 45]))
    const wasInView = !lastDrawnOwnPosition || visibleArea.contains(map.latLngToContainerPoint(lastDrawnOwnPosition))
    lastDrawnOwnPosition = position
    if (wasInView && !visibleArea.contains(map.latLngToContainerPoint(position))) {
        map.panTo(position, { animate: false })
    }
}

function drawItems() {
    if (!props.active) return
    drawPeople()
    meetingPins.clearLayers()
    for (const meeting of upcomingMeetings.value) {
        L.marker([meeting.lat, meeting.lng], { icon: meetingIcon, title: meeting.place })
            .bindPopup(popup(meeting.place, `${dateFormat.format(new Date(meeting.startsAt))} · ${meeting.owner} · ${meeting.description}`))
            .addTo(meetingPins)
    }
}

function toggleOtherPeople() {
    showOtherPeople.value = !showOtherPeople.value
    drawPeople()
}

function zoomToMyLocation() {
    const position = myLocation.value ?? outsidePinPosition.value
    if (!map || !position) return
    const { lat, lng } = position
    map.setView([lat, lng], Math.max(map.getZoom(), 18), { animate: true })
}

function toggleMeetings() {
    if (!props.userId) return emit('login')
    showMeetings.value = !showMeetings.value
    if (showMeetings.value) {
        meetingPins.addTo(map)
        refresh()
    } else {
        meetingPins.remove()
        hideMeetingList()
        clearMeetingHint()
    }
}

function hideMeetingList() {
    meetingListOpen.value = false
    filterMenuOpen.value = false
    meetingMenuId.value = null
}

function closeMeetingList() {
    hideMeetingList()
    meetingListButton.value?.focus({ preventScroll: true })
}

function focusMeeting(meeting) {
    closeMeetingList()
    map.setView([meeting.lat, meeting.lng], Math.max(map.getZoom(), 18), { animate: true })
}

function toggleMeetingFilter(event) {
    filterMenuOpen.value = !filterMenuOpen.value
    meetingMenuId.value = null
    if (filterMenuOpen.value) revealMeetingDropdown(event.currentTarget.parentElement)
}

function toggleMeetingOptions(event, id) {
    filterMenuOpen.value = false
    meetingMenuId.value = meetingMenuId.value === id ? null : id
    if (meetingMenuId.value === id) revealMeetingDropdown(event.currentTarget.parentElement)
}

async function revealMeetingDropdown(anchor) {
    await nextTick()
    const dropdown = anchor.querySelector('.meeting-options')
    const list = anchor.closest('.meeting-list')
    if (!dropdown || !list) return
    const listBounds = list.getBoundingClientRect()
    const toggleBounds = anchor.getBoundingClientRect()
    const headingBottom = list.querySelector('.meeting-list-heading').getBoundingClientRect().bottom
    const requiredHeight = dropdown.offsetHeight + 4
    if (listBounds.bottom - toggleBounds.bottom < requiredHeight &&
        toggleBounds.top - headingBottom >= requiredHeight) {
        dropdown.classList.add('opens-up')
    } else {
        list.scrollTop += Math.max(0, dropdown.getBoundingClientRect().bottom - listBounds.bottom + 4)
    }
}

function selectMeetingFilter(value) {
    meetingFilter.value = value
    filterMenuOpen.value = false
    meetingMenuId.value = null
}

async function editMeeting(meeting) {
    hideMeetingList()
    clock.value = Date.now()
    const start = Date.parse(meeting.startsAt)
    const local = new Date(start + vietnamOffset).toISOString()
    const reschedule = start <= clock.value
    meetingDate.value = reschedule ? earliest.value.date : local.slice(0, 10)
    meetingHour.value = reschedule ? '' : local.slice(11, 13)
    meetingMinute.value = reschedule ? '' : local.slice(14, 16)
    editingMeetingId.value = meeting.id
    place.value = meeting.place
    description.value = meeting.description
    meetingError.value = ''
    editing.value = true
    choosePoint(L.latLng(meeting.lat, meeting.lng))
    await nextTick()
    meetingPlaceInput.value?.focus()
}

async function refresh() {
    if (!props.active || !props.userId || !props.available || disposed) return
    const session = positionVisible ? sharingSession : undefined
    try {
        const result = await request('/api/campus', { signal: dataRequest.signal })
        if (disposed) return
        if (session && session === sharingSession && positionVisible) people.value = result.people
        clock.value = Date.now()
        meetings.value = result.meetings
        mapError.value = ''
        drawItems()
        return true
    } catch {
        if (!disposed) mapError.value = 'Chưa tải được người dùng và điểm hẹn.'
    }
}

function clearPositionFeedback() {
    window.clearTimeout(positionFeedbackTimer)
    positionFeedbackTimer = undefined
}

function waitForPrecisePosition() {
    if (positionFeedbackTimer !== undefined || locationStatus.value === lowAccuracyMessage) return
    positionFeedbackTimer = window.setTimeout(() => {
        positionFeedbackTimer = undefined
        locationStatus.value = lowAccuracyMessage
    }, locationRetryDelay)
}

function queuePosition(position, session) {
    if (sharingSession !== session || position.timestamp <= latestPositionTimestamp) return false
    window.clearTimeout(presenceRetryTimer)
    latestPositionTimestamp = position.timestamp
    pendingPosition = position
    publishPosition()
    return true
}

function publishPosition(allowRetry = true) {
    if (!sharing.value || !pendingPosition || updateInFlight || disposed) return
    const session = sharingSession
    const position = pendingPosition
    const { latitude: lat, longitude: lng, accuracy } = position.coords
    pendingPosition = undefined
    updateInFlight = request('/api/campus/presence', {
        method: 'PUT',
        headers: session.headers,
        body: JSON.stringify({ lat, lng, accuracy }),
        signal: AbortSignal.timeout(10_000),
    }, 'none').then(({ visible, status, location, expiresInMs }) => {
        if (sharingSession !== session || disposed) return
        positionVisible = visible
        sharedLocation.value = visible && location ? {
            ...location, id: props.userId, expiresAt: Date.now() + expiresInMs,
        } : null
        outsideLocation.value = status === 'outside' ? L.latLng(lat, lng) : null
        if (!visible) people.value = []
        drawPeople()
        if (visible || status === 'outside') {
            clearPositionFeedback()
            locationStatus.value = visible
                ? 'Đang chia sẻ vị trí gần đúng trong Khu II.'
                : outsidePositionMessage
        } else {
            if (locationStatus.value !== lowAccuracyMessage) locationStatus.value = checkingAccuracyMessage
            waitForPrecisePosition()
        }
        refresh()
    }).catch((error) => {
        if (sharingSession !== session || disposed) return
        clearPositionFeedback()
        const retry = allowRetry && !pendingPosition && (!error.status || error.status >= 500)
        locationStatus.value = retry
            ? 'Chưa thể cập nhật vị trí. Bản đồ đang thử lại.'
            : 'Chưa thể cập nhật vị trí lên bản đồ.'
        if (!retry) return
        presenceRetryTimer = window.setTimeout(() => {
            if (sharingSession !== session) return
            if (Date.now() - position.timestamp > initialPositionMaxAge) {
                readCurrentPosition(session)
                return
            }
            pendingPosition = position
            publishPosition(false)
        }, presenceRetryDelay)
    }).finally(() => {
        updateInFlight = null
        publishPosition()
    })
}

function handlePositionError(error) {
    if (error.code === 1) {
        stopSharing()
        locationStatus.value = 'Trình duyệt chưa cấp quyền vị trí.'
    } else if (!myLocation.value && !outsideLocation.value) {
        waitForPrecisePosition()
    }
}

function readCurrentPosition(session, maximumAge = 0) {
    navigator.geolocation.getCurrentPosition((position) => {
        if (sharingSession === session && !queuePosition(position, session)) refresh()
    }, (error) => {
        if (sharingSession !== session) return
        handlePositionError(error)
        refresh()
    }, { ...geolocationOptions, timeout: 10_000, maximumAge })
}

function startSharing() {
    if (!props.userId) return emit('login')
    if (!navigator.geolocation || !window.isSecureContext) {
        locationStatus.value = 'Cần mở trang bằng HTTPS hoặc localhost để bật vị trí.'
        return
    }
    sharing.value = true
    emit('sharing-change', true)
    const token = getToken()
    const session = { headers: token ? { Authorization: `Bearer ${token}` } : undefined }
    sharingSession = session
    latestPositionTimestamp = -Infinity
    locationStatus.value = 'Đang xác định vị trí…'
    waitForPrecisePosition()
    watchId = navigator.geolocation.watchPosition(
        (position) => queuePosition(position, session),
        (error) => {
            if (sharingSession === session) handlePositionError(error)
        },
        geolocationOptions,
    )
    readCurrentPosition(session, initialPositionMaxAge)
}

async function stopSharing() {
    if (!sharing.value) return
    const session = sharingSession
    sharing.value = false
    emit('sharing-change', false)
    sharingSession = undefined
    stopping.value = true
    clearPositionFeedback()
    window.clearTimeout(presenceRetryTimer)
    navigator.geolocation.clearWatch(watchId)
    watchId = undefined
    pendingPosition = undefined
    lastDrawnOwnPosition = undefined
    positionVisible = false
    sharedLocation.value = null
    outsideLocation.value = null
    people.value = []
    if (!disposed) drawItems()
    try {
        await updateInFlight
        await request('/api/campus/presence', { method: 'DELETE', headers: session.headers, keepalive: true }, 'none')
    } catch {
        if (!disposed) locationStatus.value = 'Đã ẩn vị trí trên bản đồ. Chưa gửi được yêu cầu dừng đến máy chủ.'
    } finally {
        stopping.value = false
    }
}

function stopLocationSharing() {
    if (!sharing.value) return
    locationStatus.value = 'Đã tắt chia sẻ vị trí.'
    return stopSharing()
}

function toggleSharing() {
    if (sharing.value) stopLocationSharing()
    else startSharing()
}

defineExpose({ stopLocationSharing, refreshMap: refresh })

function choosePoint(point) {
    if (!editing.value) return
    selectedPoint.value = point
    chosenPin?.remove()
    chosenPin = L.marker(point, { icon: draftIcon, interactive: false, keyboard: false }).addTo(map)
}

function clearMeetingHint() {
    clearTimeout(meetingHintTimer)
    meetingHint?.remove()
    meetingHint = undefined
}

function scheduleMeetingHint(event) {
    clearMeetingHint()
    if (!map || !showMeetings.value || editing.value || event.pointerType === 'touch' || event.buttons ||
        event.target.closest('.leaflet-control, .leaflet-popup, .leaflet-marker-icon')) return

    const point = map.mouseEventToLatLng(event)
    meetingHintTimer = setTimeout(() => {
        meetingHint = L.tooltip({
            direction: 'auto', offset: [12, 10], opacity: 1, className: 'campus-meeting-hint',
        }).setLatLng(point)
            .setContent('Nhấn giữ một vị trí trong Khu II Đại học Cần Thơ để tạo điểm hẹn.')
            .addTo(map)
    }, meetingHintDelay)
}

function leaveMap() {
    cancelMapPress()
    clearMeetingHint()
}

function cancelMapPress() {
    clearTimeout(press?.timer)
    press = undefined
}

function startMapPress(event) {
    hideMeetingList()
    clearMeetingHint()
    if (!showMeetings.value) return
    if (!event.isPrimary || event.button !== 0) {
        cancelMapPress()
        return
    }
    if (!map || saving.value || event.target.closest('.leaflet-control, .leaflet-popup, .leaflet-marker-icon')) return

    cancelMapPress()
    const point = map.mouseEventToLatLng(event)
    press = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timer: setTimeout(() => {
            cancelMapPress()
            openMeetingForm(point, event.pointerId)
        }, holdDuration),
    }
}

function moveMapPress(event) {
    scheduleMeetingHint(event)
    if (press?.id === event.pointerId &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) > holdTolerance) {
        cancelMapPress()
    }
}

function insideCampus({ lat, lng }) {
    let inside = false
    for (let i = 0, j = campusRing.length - 1; i < campusRing.length; j = i++) {
        const [x, y] = campusRing[i]
        const [previousX, previousY] = campusRing[j]
        if ((y > lat) !== (previousY > lat) &&
            lng < (previousX - x) * (lat - y) / (previousY - y) + x) inside = !inside
    }
    return inside
}

function clearBoundaryWarning() {
    clearTimeout(boundaryWarningTimer)
    boundaryWarning?.remove()
    boundaryWarning = undefined
}

function resetBoundaryOutline() {
    if (warningPointerId === undefined) return
    warningPointerId = undefined
    campusArea?.setStyle({ color: campusOutlineColor })
}

function releaseBoundaryWarning(event) {
    if (warningPointerId === event.pointerId) resetBoundaryOutline()
}

function warnAtPoint(point, message, pointerId) {
    clearBoundaryWarning()
    const content = document.createElement('span')
    content.setAttribute('role', 'alert')
    content.textContent = message
    boundaryWarning = L.tooltip({ direction: 'auto', opacity: 1, className: 'campus-boundary-warning' })
        .setLatLng(point).setContent(content).addTo(map)
    if (campusArea) {
        warningPointerId = pointerId
        campusArea.setStyle({ color: '#c52b37' })
    }
    boundaryWarningTimer = setTimeout(clearBoundaryWarning, 3200)
}

async function openMeetingForm(point, pointerId) {
    if (disposed || !showMeetings.value || editing.value || saving.value) return

    if (!props.userId) {
        emit('login')
        return
    }
    if (!props.available) {
        emit('toast', 'Chưa kết nối được máy chủ để tạo điểm hẹn.')
        return
    }

    if (!campusRing) {
        warnAtPoint(point, 'Chưa tải được ranh giới Khu II.')
        return
    }
    if (!insideCampus(point)) {
        warnAtPoint(point, 'Vị trí này nằm ngoài Khu II Đại học Cần Thơ.', pointerId)
        return
    }
    clearBoundaryWarning()
    clock.value = Date.now()
    if (meetingDate.value < earliest.value.date) {
        meetingDate.value = earliest.value.date
        meetingHour.value = meetingMinute.value = ''
    }
    editing.value = true
    meetingError.value = ''
    choosePoint(point)
    await nextTick()
    meetingPlaceInput.value?.focus()
}

async function scrollMeetingFormToBottom() {
    await nextTick()
    const body = meetingFormBody.value
    if (body) body.scrollTop = body.scrollHeight
}

function closeForm() {
    attemptedMeetingSave.value = false
    editing.value = false
    editingMeetingId.value = null
    place.value = description.value = meetingDate.value = meetingHour.value = meetingMinute.value = ''
    meetingError.value = ''
    chosenPin?.remove()
    selectedPoint.value = null
}

async function saveMeeting() {
    if (saving.value) return
    clock.value = Date.now()
    attemptedMeetingSave.value = true
    meetingError.value = ''
    const invalid = Object.keys(meetingFieldErrors.value).find((field) => meetingFieldErrors.value[field])
    if (invalid) {
        await nextTick()
        document.getElementById(`campus-meeting-${invalid}-error`)?.scrollIntoView({ block: 'nearest' })
        return
    }
    if (!selectedPoint.value) {
        meetingError.value = 'Vui lòng chọn vị trí điểm hẹn trên bản đồ.'
        return
    }
    const startsAt = new Date(meetingStart.value).toISOString()
    saving.value = true
    meetingError.value = ''
    try {
        const { lat, lng } = selectedPoint.value
        const path = editingMeetingId.value ? `/api/campus/meetings/${editingMeetingId.value}` : '/api/campus/meetings'
        await request(path, {
            method: editingMeetingId.value ? 'PATCH' : 'POST',
            body: JSON.stringify({
                lat, lng, place: place.value.trim(), description: description.value.trim(), startsAt,
            }),
        })
        closeForm()
        await refresh()
    } catch (error) {
        meetingError.value = error.message
    } finally {
        saving.value = false
    }
}

async function removeMeeting(id) {
    meetingMenuId.value = null
    try {
        await request(`/api/campus/meetings/${id}`, { method: 'DELETE' })
        await refresh()
    } catch (error) {
        emit('toast', error.message)
    }
}

function hideWhenInactive() {
    if (document.hidden && sharing.value) {
        locationStatus.value = 'Đã dừng chia sẻ khi rời tab bản đồ.'
        stopSharing()
    }
}

watch(() => props.active, async (active) => {
    if (!active) {
        leaveMap()
        closeMeetingList()
        if (editing.value) closeForm()
        return
    }
    await nextTick()
    if (disposed || !props.active || !map) return
    map.invalidateSize({ pan: false })
    drawItems()
    refresh()
})

onMounted(async () => {
    await rotationReady
    if (disposed) return
    map = L.map(canvas.value, {
        minZoom, maxZoom, scrollWheelZoom: false, zoomControl: false,
        rotate: true, bearing: campusBearing, touchRotate: true, rotateControl: false,
    }).setView(initialCenter, initialZoom)
    map.on('zoomend', () => { zoom.value = map.getZoom() })
    map.on('rotate', () => { bearing.value = Math.round(map.getBearing()) % 360 })
    mapReady.value = true
    basemapLayers[basemap.value].addTo(map)
    for (const layer of Object.values(basemapLayers)) {
        map.attributionControl.addAttribution(layer.getAttribution())
    }
    avatars = L.layerGroup().addTo(map)
    meetingPins = L.layerGroup()
    map.on('dragstart zoomstart rotate', leaveMap)
    map.on('movestart', clearMeetingHint)
    document.addEventListener('visibilitychange', hideWhenInactive)
    window.addEventListener('pointerup', releaseBoundaryWarning, true)
    window.addEventListener('pointercancel', releaseBoundaryWarning, true)
    window.addEventListener('blur', resetBoundaryOutline)
    refresh()
    poll = window.setInterval(() => {
        if (document.hidden || (!props.active && !sharing.value)) return
        const previousCount = upcomingMeetings.value.length
        const hadLocation = Boolean(myLocation.value)
        clock.value = Date.now()
        const locationExpired = hadLocation && !myLocation.value
        if (locationExpired) {
            locationStatus.value = 'Vị trí đã hết hạn. Bản đồ đang lấy lại tọa độ.'
            waitForPrecisePosition()
        }
        if (upcomingMeetings.value.length !== previousCount) drawItems()
        else if (locationExpired) drawPeople()
        if (!sharing.value || updateInFlight) {
            refresh()
            return
        }
        readCurrentPosition(sharingSession)
    }, 12_000)
    try {
        const boundary = await request('/api/campus/boundary', { signal: dataRequest.signal }, 'none')
        if (disposed) return
        campusRing = boundary.coordinates[0]
        campusArea = L.geoJSON(boundary, {
            interactive: false,
            style: { color: campusOutlineColor, weight: 2, fillOpacity: 0.08 },
        }).addTo(map)
        panBounds.value = campusArea.getBounds().pad(0.55)
        map.setMaxBounds(panBounds.value)
        defaultBounds = campusArea.getBounds().extend(campusRoadPoint)
        if (props.active && bearing.value === campusBearing && map.getZoom() === initialZoom &&
            map.getCenter().equals(L.latLng(initialCenter))) resetMapView()
        drawPeople()
    } catch {
        // Bản đồ nền vẫn có thể mở khi API chưa sẵn sàng.
    }
})

onBeforeUnmount(() => {
    disposed = true
    leaveMap()
    clearBoundaryWarning()
    dataRequest.abort()
    window.clearInterval(poll)
    document.removeEventListener('visibilitychange', hideWhenInactive)
    window.removeEventListener('pointerup', releaseBoundaryWarning, true)
    window.removeEventListener('pointercancel', releaseBoundaryWarning, true)
    window.removeEventListener('blur', resetBoundaryOutline)
    stopSharing()
    map?.remove()
})
</script>

<template>
    <div class="campus-layout">
        <BackNavButton label="Quay lại bảng tin" @click="router.push({ name: 'forum' })" />
        <section class="campus-page" aria-labelledby="campus-heading">
            <header class="campus-header">
                <Icon name="map" :size="27" />
                <div>
                    <h1 id="campus-heading">Bản đồ Khu II</h1>
                    <p>Đại học Cần Thơ</p>
                </div>
            </header>
            <p class="campus-note" :class="{ 'campus-note-status': locationStatus }">
                {{ locationStatus || 'Chia sẻ vị trí trong Khu II và tạo điểm hẹn để hỏi bài, học nhóm hoặc trao đổi tài liệu.' }}
            </p>
            <div class="campus-map-frame">
                <div ref="canvas" class="campus-map" aria-label="Bản đồ tương tác Đại học Cần Thơ Khu II"
                    @pointerdown="startMapPress" @pointermove="moveMapPress" @pointerup="cancelMapPress"
                    @pointerenter="scheduleMeetingHint" @pointercancel="leaveMap" @pointerleave="leaveMap"
                    @contextmenu.prevent></div>
                <div class="map-actions" role="group" aria-label="Thao tác trên bản đồ">
                    <div class="meeting-menu" @keydown.esc.stop="closeMeetingList">
                        <button type="button" :disabled="!mapReady" :aria-pressed="showMeetings"
                            @click="toggleMeetings">
                            <Icon name="map-pin" :size="16" />
                            {{ showMeetings ? 'Ẩn điểm hẹn' : 'Xem điểm hẹn' }}
                        </button>
                        <button v-if="showMeetings" ref="meetingListButton" type="button" class="meeting-list-toggle"
                            title="Điểm hẹn của bạn" aria-label="Điểm hẹn của bạn" :aria-expanded="meetingListOpen"
                            aria-controls="campus-my-meetings"
                            @click="meetingListOpen ? hideMeetingList() : (meetingListOpen = true)">
                            <Icon name="list" :size="17" />
                        </button>
                        <section v-if="showMeetings && meetingListOpen" id="campus-my-meetings" class="meeting-list"
                            aria-labelledby="campus-my-meetings-heading">
                            <div class="meeting-list-heading">
                                <div>
                                    <h2 id="campus-my-meetings-heading">Điểm hẹn của bạn</h2>
                                    <small>{{ activeMeetingFilter.label }}</small>
                                </div>
                                <div class="meeting-option-anchor">
                                    <button type="button" class="meeting-icon-button" aria-label="Lọc điểm hẹn"
                                        title="Lọc điểm hẹn" :aria-expanded="filterMenuOpen"
                                        @click="toggleMeetingFilter">
                                        <Icon name="filter" :size="16" />
                                    </button>
                                    <div v-if="filterMenuOpen" class="meeting-options" role="group"
                                        aria-label="Thời gian điểm hẹn">
                                        <button v-for="option in meetingFilters" :key="option.value" type="button"
                                            :aria-pressed="meetingFilter === option.value"
                                            @click="selectMeetingFilter(option.value)">
                                            {{ option.label }}
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <p v-if="!myMeetings.length" role="status">
                                {{ activeMeetingFilter.empty }}
                            </p>
                            <ul v-else>
                                <li v-for="meeting in myMeetings" :key="meeting.id">
                                    <button type="button" class="meeting-list-item" @click="focusMeeting(meeting)">
                                        <strong>{{ meeting.place }}</strong>
                                        <time :datetime="meeting.startsAt">{{ dateFormat.format(new
                                            Date(meeting.startsAt)) }}</time>
                                        <span>{{ meeting.description }}</span>
                                    </button>
                                    <div class="meeting-option-anchor">
                                        <button type="button" class="meeting-icon-button" title="Thao tác"
                                            :aria-label="`Thao tác cho ${meeting.place}`"
                                            :aria-expanded="meetingMenuId === meeting.id"
                                            @click="toggleMeetingOptions($event, meeting.id)">
                                            <Icon name="ellipsis-vertical" :size="17" />
                                        </button>
                                        <div v-if="meetingMenuId === meeting.id" class="meeting-options" role="group"
                                            aria-label="Thao tác điểm hẹn">
                                            <button type="button" @click="editMeeting(meeting)">
                                                <Icon name="edit" :size="15" /> Sửa
                                            </button>
                                            <button type="button" class="meeting-delete"
                                                @click="removeMeeting(meeting.id)">
                                                <Icon name="trash" :size="15" /> Xóa
                                            </button>
                                        </div>
                                    </div>
                                </li>
                            </ul>
                        </section>
                    </div>
                    <button type="button" :disabled="!mapReady || stopping || (Boolean(userId) && !available)"
                        :aria-pressed="sharing" @click="toggleSharing">
                        <Icon name="locate" :size="16" />
                        {{ stopping ? 'Đang tắt chia sẻ…' : sharing ? 'Tắt chia sẻ' : 'Chia sẻ vị trí' }}
                    </button>
                </div>
                <div class="map-view-controls">
                    <div class="map-control-stack" role="group" aria-label="Thu phóng bản đồ">
                        <button type="button" :disabled="!mapReady || zoom >= maxZoom" aria-label="Phóng to"
                            title="Phóng to" @click="map.zoomIn()">
                            <Icon name="plus" :size="19" />
                        </button>
                        <button type="button" :disabled="!mapReady || zoom <= minZoom" aria-label="Thu nhỏ"
                            title="Thu nhỏ" @click="map.zoomOut()">
                            <Icon name="minus" :size="19" />
                        </button>
                    </div>
                    <div class="map-control-stack" role="group" aria-label="Xoay hướng bản đồ">
                        <button type="button" :disabled="!mapReady" aria-label="Xoay trái 15 độ" title="Xoay trái 15°"
                            @click="rotateMap(bearing - 15)">
                            <Icon name="rotate-left" :size="17" />
                        </button>
                        <button type="button" :disabled="!mapReady" aria-label="Xoay phải 15 độ" title="Xoay phải 15°"
                            @click="rotateMap(bearing + 15)">
                            <Icon name="rotate-right" :size="17" />
                        </button>
                        <button type="button" :disabled="!mapReady" aria-label="Khôi phục góc và mức thu phóng mặc định"
                            title="Mặc định" @click="resetMapView">
                            <Icon name="home" :size="17" />
                        </button>
                    </div>
                </div>
                <div v-if="myLocation || outsidePinPosition" class="map-location-controls" role="group"
                    aria-label="Vị trí trên bản đồ">
                    <button type="button" aria-label="Phóng đến vị trí của tôi" title="Phóng đến vị trí của tôi"
                        @click="zoomToMyLocation">
                        <Icon name="locate" :size="20" />
                    </button>
                    <button v-if="myLocation" type="button" aria-label="Hiện vị trí người khác"
                        :aria-pressed="showOtherPeople"
                        :title="showOtherPeople ? 'Ẩn vị trí người khác' : 'Hiện vị trí người khác'"
                        @click="toggleOtherPeople">
                        <Icon :name="showOtherPeople ? 'user' : 'user-off'" :size="20" />
                    </button>
                </div>
                <div v-if="outsideLocation" class="map-outside-location">
                    <Icon name="locate" :size="17" />
                    <div>
                        <strong>Ngoài Khu II · Chỉ mình bạn thấy</strong>
                        <small v-if="outsideMapDistance">Ngoài vùng bản đồ · Cách trung tâm Khu II khoảng {{
                            outsideMapDistance }}</small>
                    </div>
                </div>
                <button type="button" class="basemap-preview" :disabled="!mapReady" :aria-label="basemapSwitchLabel"
                    :title="basemapSwitchLabel" @click="setBasemap(alternateBasemap)">
                    <img :src="basemapPreview" alt="" width="56" height="56" />
                </button>
            </div>

            <Teleport to="body">
                <BaseModal v-if="editing" variant="composer" max-width="560px" @close="!saving && closeForm()">
                    <form class="meeting-form" novalidate aria-labelledby="meeting-form-title" :aria-busy="saving"
                        @submit.prevent="saveMeeting" @keydown.ctrl.enter.prevent="saveMeeting"
                        @keydown.meta.enter.prevent="saveMeeting">
                        <header class="meeting-form-header">
                            <span class="meeting-form-badge">
                                <Icon name="map-pin" :size="20" />
                            </span>
                            <div>
                                <h2 id="meeting-form-title">{{ meetingTitle }}</h2>
                                <p>Điểm hẹn hiển thị cho người dùng đã đăng nhập.</p>
                            </div>
                            <button type="button" class="meeting-form-close" aria-label="Đóng" :disabled="saving"
                                @click="closeForm">
                                <Icon name="close" :size="18" />
                            </button>
                        </header>
                        <div ref="meetingFormBody" class="meeting-form-body">
                            <fieldset class="meeting-form-fields" :disabled="saving">
                                <p v-if="attemptedMeetingSave && meetingFieldErrors.place"
                                    id="campus-meeting-place-error" class="meeting-error" role="alert">{{
                                    meetingFieldErrors.place }}</p>
                                <label>
                                    <span>Địa điểm <span class="required-mark" aria-hidden="true">*</span></span>
                                    <input ref="meetingPlaceInput" v-model="place" :maxlength="maxPlaceLength" required
                                        :aria-invalid="attemptedMeetingSave && Boolean(meetingFieldErrors.place)"
                                        placeholder="Nhập địa điểm" />
                                    <small class="meeting-counter">{{ place.length }}/{{ maxPlaceLength }}</small>
                                </label>
                                <p v-if="attemptedMeetingSave && meetingFieldErrors.description"
                                    id="campus-meeting-description-error" class="meeting-error" role="alert">{{
                                    meetingFieldErrors.description }}</p>
                                <label>
                                    <span>Nội dung <span class="required-mark" aria-hidden="true">*</span></span>
                                    <textarea ref="meetingDescriptionInput" v-model="description"
                                        :maxlength="maxDescriptionLength" rows="3" required
                                        :aria-invalid="attemptedMeetingSave && Boolean(meetingFieldErrors.description)"
                                        placeholder="Nhập nội dung cuộc hẹn"></textarea>
                                    <small class="meeting-counter">{{ description.length }}/{{ maxDescriptionLength
                                        }}</small>
                                </label>
                                <div class="meeting-time-field" role="group"
                                    aria-labelledby="campus-meeting-time-label">
                                    <p v-if="attemptedMeetingSave && meetingFieldErrors.time"
                                        id="campus-meeting-time-error" class="meeting-error" role="alert">{{
                                        meetingFieldErrors.time }}</p>
                                    <span id="campus-meeting-time-label">Thời điểm <span class="required-mark"
                                            aria-hidden="true">*</span></span>
                                    <MeetingDateTimePicker v-model:date="meetingDate" v-model:hour="meetingHour"
                                        v-model:minute="meetingMinute" :minimum-date="earliest.date"
                                        :today="todayInVietnam" :hours="availableHours" :minutes="availableMinutes"
                                        @picker-open="scrollMeetingFormToBottom" />
                                </div>
                                <p v-if="meetingError" class="meeting-error" role="alert">{{ meetingError }}</p>
                            </fieldset>
                        </div>
                        <footer class="meeting-actions">
                            <button type="button" class="meeting-cancel" :disabled="saving"
                                @click="closeForm">Hủy</button>
                            <button type="submit" class="meeting-submit" :disabled="saving">
                                {{ saving ? 'Đang lưu…' : 'Lưu điểm hẹn' }}
                            </button>
                        </footer>
                    </form>
                </BaseModal>
            </Teleport>
        </section>
    </div>
</template>

<style scoped>
.campus-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
}

@media (min-width: 651px) {
    .campus-page {
        grid-area: 1 / 1;
    }
}

.campus-page {
    min-width: 0;
    overflow: hidden;
    border: 1px solid #dce9e1;
    border-radius: 18px;
    background: #fff;
    color: #193c2e;
}

.campus-header {
    display: flex;
    gap: 14px;
    align-items: center;
    padding: 22px;
    background: #e7f4ed;
}

.campus-header h1 {
    margin: 0;
    font-size: clamp(22px, 4vw, 32px);
}

.campus-header p,
.meeting-list p {
    margin: 4px 0 0;
}

.campus-controls {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    padding: 12px 16px 0;
}

.campus-page button {
    border: 1px solid #bfdcc9;
    border-radius: 8px;
    background: #eff8f2;
    color: #215b40;
    font: inherit;
    font-size: 13px;
    padding: 7px 10px;
    cursor: pointer;
}

.campus-page button:disabled {
    opacity: .55;
    cursor: default;
}

.campus-note {
    padding-inline: 16px;
    font-size: 13px;
}

.campus-note-status {
    color: #215b40;
    font-weight: 600;
}

.map-actions,
.map-view-controls {
    position: absolute;
    top: 12px;
    z-index: 1;
    display: flex;
    gap: 8px;
}

.map-actions {
    inset-inline: 12px 61px;
    align-items: flex-start;
    flex-wrap: wrap;
    pointer-events: none;
}

.map-actions>* {
    pointer-events: auto;
}

.meeting-menu {
    position: relative;
    display: grid;
    justify-items: start;
    gap: 6px;
}

.map-actions .meeting-list-toggle {
    display: grid;
    place-items: center;
    width: 34px;
    height: 32px;
    padding: 0;
}

.map-actions button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: #fff;
    box-shadow: 0 2px 8px #0002;
}

.map-actions button[aria-pressed="true"] {
    background: #215b40;
    border-color: #215b40;
    color: #fff;
}

.map-view-controls {
    inset-inline-end: var(--map-controls-inset);
    flex-direction: column;
}

.map-control-stack {
    display: grid;
    width: 38px;
    background: #fff;
    border: 1px solid #d9e5dd;
    border-radius: 10px;
    box-shadow: 0 2px 8px #0003;
}

.map-control-stack>button {
    display: grid;
    place-items: center;
    height: 31px;
    min-width: 0;
    padding: 0;
    background: transparent;
    border: 0;
    border-radius: 0;
}

.map-control-stack> :first-child {
    border-radius: 9px 9px 0 0;
}

.map-control-stack> :last-child {
    border-radius: 0 0 9px 9px;
}

.map-control-stack> :not(:first-child) {
    border-top: 1px solid #edf2ee;
}

.map-control-stack button:hover:not(:disabled) {
    background: #edf7f0;
}

.campus-map-frame {
    position: relative;
    container-type: inline-size;
    --map-controls-inset: 12px;
    --campus-map-height: clamp(396px, 54vh, 540px);
}

.map-location-controls {
    position: absolute;
    z-index: 1;
    inset-inline-end: var(--map-controls-inset);
    bottom: 96px;
    display: grid;
    gap: 6px;
}

.map-location-controls button {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    background: #fff;
    box-shadow: 0 2px 6px #0003;
}

.map-location-controls button[aria-pressed="true"] {
    background: #215b40;
    border-color: #215b40;
    color: #fff;
}

.map-outside-location {
    position: absolute;
    z-index: 1;
    inset-inline-start: 12px;
    bottom: 32px;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: calc(100% - 92px);
    padding: 7px 10px;
    border: 1px solid #e3c891;
    border-radius: 8px;
    background: #fff9eb;
    color: #72471a;
    box-shadow: 0 2px 6px #0002;
    font-size: 13px;
    pointer-events: none;
}

.map-outside-location svg {
    flex: none;
}

.map-outside-location small {
    display: block;
    font-size: 12px;
}

.campus-page .basemap-preview {
    position: absolute;
    z-index: 1;
    inset-inline-end: var(--map-controls-inset);
    bottom: 32px;
    display: block;
    width: 56px;
    height: 56px;
    padding: 0;
    overflow: hidden;
    border: 2px solid #fff;
    border-radius: 10px;
    background: #e5efe7;
    box-shadow: 0 2px 8px #0005;
}

.basemap-preview img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.basemap-preview:focus-visible {
    outline: 2px solid #215b40;
    outline-offset: 2px;
}

.campus-map {
    height: var(--campus-map-height);
    z-index: 0;
    overscroll-behavior: contain;
    background: #edf2ec;
    -webkit-touch-callout: none;
    user-select: none;
}

.campus-map :deep(.campus-meeting-hint) {
    width: max-content;
    max-width: min(225px, calc(100vw - 64px));
    padding: 7px 10px;
    white-space: normal;
    background: #fff;
    border: 1px solid #cee2d5;
    border-radius: 8px;
    color: #215b40;
    font-weight: 600;
    pointer-events: none;
}

.campus-map :deep(.campus-boundary-warning) {
    width: max-content;
    max-width: min(260px, calc(100vw - 64px));
    padding: 8px 12px;
    white-space: normal;
    line-height: 1.4;
    border-color: #e5a0a7;
    border-radius: 8px;
    background: #fff;
    color: #971d29;
    font-weight: 700;
}

.campus-map :deep(.campus-marker) {
    display: grid;
    place-items: center;
    border: 2px solid #fff;
    border-radius: 50%;
    color: white;
    font-weight: 800;
    box-shadow: 0 2px 8px #0005;
}

.campus-map :deep(.campus-marker:not(.is-own-location)) {
    background: #216b53;
}

.campus-map :deep(.campus-marker.is-own-location) {
    --campus-halo-color: var(--avatar-accent, #7966ad);
    box-shadow:
        0 0 0 4px color-mix(in srgb, var(--campus-halo-color) 30%, transparent),
        0 0 13px 5px color-mix(in srgb, var(--campus-halo-color) 40%, transparent),
        0 2px 8px #0005;
}

.campus-map :deep(.campus-meeting-pin) {
    color: #b54828;
    filter: drop-shadow(0 2px 3px #0006);
}

.campus-map :deep(.campus-meeting-pin.is-draft) {
    color: #d07825;
}

.campus-map :deep(.campus-meeting-pin svg) {
    display: block;
    stroke: #fff;
}

.campus-map :deep(.campus-meeting-pin path) {
    fill: currentColor;
}

.campus-map :deep(.campus-meeting-pin circle) {
    fill: #fff;
    stroke: none;
}

.meeting-list {
    position: absolute;
    inset-inline-start: 0;
    top: calc(100% + 6px);
    box-sizing: border-box;
    width: min(max(33cqw, 168px), calc(100cqw - 72px));
    min-height: 11rem;
    max-height: calc(var(--campus-map-height) - 106px);
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
    scrollbar-color: #b3c5ba transparent;
    overscroll-behavior: contain;
    padding: 0 10px 10px;
    border: 1px solid #d9e5dd;
    border-radius: 10px;
    background: #fff;
    box-shadow: 0 6px 20px #0003;
    overflow-wrap: anywhere;
}

.meeting-list p {
    font-size: 13px;
}

.meeting-form {
    display: flex;
    flex-direction: column;
    min-height: 0;
    color: #17392d;
}

.meeting-form-header {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: start;
    gap: 12px;
    padding: 20px;
    background: linear-gradient(120deg, #eaf6ef, #f8fbf9 82%);
    border-bottom: 1px solid #e1ece4;
}

.meeting-form-header h2 {
    margin: 0 0 4px;
    font-size: clamp(19px, 4vw, 25px);
}

.meeting-form-header p {
    color: #53685b;
}

.meeting-form-badge {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: #17684f;
    color: #fff;
}

.meeting-form-close {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid #dce7df;
    border-radius: 9px;
    background: #fff;
    color: #355c49;
    cursor: pointer;
}

.meeting-form-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
}

.meeting-form-fields {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 16px 20px;
    border: 0;
    min-inline-size: 0;
}

.meeting-form-header,
.meeting-actions {
    flex-shrink: 0;
}

.required-mark {
    color: #a52130;
}

.meeting-counter {
    position: absolute;
    inset-inline-end: 12px;
    bottom: 10px;
    pointer-events: none;
    color: #526d5d;
    font-size: 11px;
}

.meeting-list h2 {
    margin: 0;
    font-size: 17px;
}

.meeting-form p {
    margin: 0;
    font-size: 13px;
}

.meeting-form label,
.meeting-time-field {
    display: grid;
    gap: 5px;
    min-width: 0;
    font-size: 13px;
    font-weight: 650;
}

.meeting-form label {
    position: relative;
}

.meeting-form input,
.meeting-form textarea {
    border: 1px solid #cddfd4;
    border-radius: 10px;
    background: #f7faf8;
    color: #17392d;
    padding: 9px 10px;
    font: inherit;
    font-weight: 400;
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
}

.meeting-form input {
    padding-inline-end: 58px;
}

.meeting-form textarea {
    field-sizing: content;
    resize: none;
    min-height: 80px;
    max-height: 180px;
    overflow-y: auto;
    scrollbar-width: thin;
    padding-bottom: 27px;
}

.meeting-form label:has(textarea) .meeting-counter {
    inset-inline-end: 18px;
}

.meeting-form :is(input, textarea, select, button):focus-visible {
    outline: 2px solid #238362;
    outline-offset: 2px;
}

.meeting-form :disabled {
    opacity: .55;
    cursor: default;
}

.meeting-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: flex-end;
    padding: 12px 20px;
    border-top: 1px solid #e1ece4;
    background: #f7faf8;
}

.meeting-cancel,
.meeting-submit {
    min-height: 40px;
    padding: 0 15px;
    border: 1px solid #d4e4da;
    border-radius: 10px;
    background: #fff;
    color: #215b40;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
}

.meeting-submit {
    border-color: #17684f;
    background: #17684f;
    color: #fff;
}

.meeting-submit:hover:not(:disabled) {
    background: #10523e;
}

.meeting-cancel:hover:not(:disabled) {
    background: #edf7f0;
}

.meeting-error {
    font-weight: 400;
    color: #a52130;
    background: #fff1f2;
    border: 1px solid #f2c8ce;
    border-radius: 8px;
    padding: 8px 10px;
}

.meeting-form [aria-invalid="true"] {
    border-color: #c8606d;
}

.meeting-list ul {
    margin: 0;
    padding: 0;
    list-style: none;
}

.meeting-list li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: 4px;
    border-bottom: 1px solid #e3eee7;
}

.map-actions .meeting-list-item {
    display: grid;
    justify-items: start;
    gap: 4px;
    width: 100%;
    min-width: 0;
    text-align: left;
}

.map-actions .meeting-list-item,
.map-actions .meeting-icon-button,
.map-actions .meeting-options button {
    border-color: transparent;
    box-shadow: none;
}

.map-actions .meeting-list-item:hover {
    background: #edf7f0;
}

.meeting-list-heading {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: 5px;
    margin-inline: -10px;
    padding: 10px;
    background: #fff;
    border-bottom: 1px solid #edf2ee;
}

.meeting-list-heading small {
    color: #526d5d;
    font-size: 11px;
}

.map-actions .meeting-icon-button {
    display: grid;
    flex: 0 0 30px;
    place-items: center;
    width: 30px;
    height: 32px;
    padding: 0;
}

.meeting-option-anchor {
    position: relative;
}

.meeting-options {
    position: absolute;
    z-index: 2;
    inset-inline-end: 0;
    top: calc(100% + 4px);
    display: grid;
    min-width: 104px;
    gap: 2px;
    padding: 4px;
    background: #fff;
    border: 1px solid #d9e5dd;
    border-radius: 8px;
    box-shadow: 0 4px 14px #0002;
}

.meeting-options.opens-up {
    top: auto;
    bottom: calc(100% + 4px);
}

.map-actions .meeting-options button {
    justify-content: flex-start;
    padding: 5px 7px;
    white-space: nowrap;
}

.map-actions .meeting-options button:hover {
    background: #edf7f0;
}

.map-actions .meeting-options button[aria-pressed="true"] {
    background: #e4f3e9;
    color: #215b40;
}

.map-actions .meeting-options .meeting-delete {
    color: #9d2d36;
}

.map-actions .meeting-options .meeting-delete:hover {
    background: #fff1f2;
}

.meeting-list time,
.meeting-list-item span {
    font-size: 12px;
    color: #526d5d;
}
</style>
