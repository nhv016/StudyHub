<script>
import { h } from 'vue'

export default {
  render() {
    const drawings = {
      'ellipsis-vertical': [['path', { d: 'M12 5v.01m0 6.99v.01m0 6.99v.01', 'stroke-width': 3 }]],
      filter: [['path', { d: 'M4 5h16l-6 7v6l-4 2v-8z' }]],
      ellipsis: [['path', { d: 'M5 12h.01M12 12h.01M19 12h.01', 'stroke-width': 3 }]],
      edit: [['path', { d: 'm15 5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z' }]],
      trash: [['path', { d: 'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7' }]],
      copy: [['rect', { x: 8, y: 8, width: 12, height: 12, rx: 2 }], ['path', { d: 'M16 5a1 1 0 0 0-1-1H6a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1' }]],
      'fit-width': [['path', { d: 'M3 5v14m18-14v14M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3' }]],
      grid: [['rect', { x: 3, y: 3, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 14, y: 3, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 3, y: 14, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 14, y: 14, width: 7, height: 7, rx: 1.5 }]],
      upload: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['path', { d: 'm17 8-5-5-5 5M12 3v12' }]],
      flag: [['path', { d: 'M4 22V5' }], ['path', { d: 'M4 5c5-4 9 4 15 0v11c-6 4-10-4-15 0' }]],
      lock: [['rect', { x: 5, y: 10, width: 14, height: 11, rx: 2 }], ['path', { d: 'M8 10V7a4 4 0 0 1 8 0v3m-4 5v2' }]],
      user: [['circle', { cx: 12, cy: 7, r: 4 }], ['path', { d: 'M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2' }]],
      'user-off': [['path', { d: 'M9.4 4A4 4 0 0 1 15 9.6M13 11a4 4 0 0 1-5-5M4 21v-2a4 4 0 0 1 4-4h7m5 5v1M3 3l18 18' }]],
      users: [['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' }], ['circle', { cx: 10, cy: 7, r: 4 }], ['path', { d: 'M20 21v-2a4 4 0 0 0-3-3.87' }], ['path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' }]],
      history: [['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }], ['path', { d: 'M3 3v5h5' }], ['path', { d: 'M12 7v5l3 2' }]],
      mic: [['rect', { x: 9, y: 2, width: 6, height: 12, rx: 3 }], ['path', { d: 'M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8' }]],
      chat: [['path', { d: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z' }]],
      book: [['path', { d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20' }], ['path', { d: 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z' }]],
      pin: [['path', { d: 'M16 9V4l1-1V2H7v1l1 1v5c0 1.1-.9 2-2 2v3h12v-3c-1.1 0-2-.9-2-2Z M12 14v8' }]],
      bookmark: [['path', { d: 'M6 4.5A2.5 2.5 0 0 1 8.5 2h7A2.5 2.5 0 0 1 18 4.5V22l-6-4-6 4z' }]],
      search: [['circle', { cx: 11, cy: 11, r: 7 }], ['path', { d: 'm20 20-4-4' }]],
      'map-pin': [['path', { d: 'M20 9c0 5.2-8 12-8 12S4 14.2 4 9a8 8 0 1 1 16 0Z' }], ['circle', { cx: 12, cy: 9, r: 2.5 }]],
      list: [['path', { d: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01' }]],
      locate: [['circle', { cx: 12, cy: 12, r: 7 }], ['circle', { cx: 12, cy: 12, r: 2 }], ['path', { d: 'M12 2v3m0 14v3M2 12h3m14 0h3' }]],
      map: [['path', { d: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15' }]],
      bell: [['path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }], ['path', { d: 'M10 21h4' }]],
      minus: [['path', { d: 'M5 12h14' }]],
      'rotate-left': [['path', { d: 'M3 4v6h6M3.6 10a8 8 0 1 1 1.9 8' }]],
      'rotate-right': [['path', { d: 'M21 4v6h-6m5.4 0a8 8 0 1 0-1.9 8' }]],
      home: [['path', { d: 'M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-8h6v8' }]],
      plus: [['path', { d: 'M12 5v14M5 12h14' }]],
      heart: [['path', { d: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z' }]],
      message: [['path', { d: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z' }]],
      spark: [['path', { d: 'm12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z' }], ['path', { d: 'm19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z' }]],
      arrow: [['path', { d: 'M7 17 17 7M7 7h10v10' }]],
      download: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['path', { d: 'm7 10 5 5 5-5M12 15V3' }]],
      close: [['path', { d: 'm18 6-12 12M6 6l12 12' }]],
      calendar: [['rect', { x: 3, y: 5, width: 18, height: 16, rx: 2 }], ['path', { d: 'M7 3v4m10-4v4M3 10h18' }]],
      chevron: [['path', { d: 'm9 18 6-6-6-6' }]],
      shield: [['path', { d: 'M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z' }], ['path', { d: 'm9 12 2 2 4-4' }]],
      settings: [
        ['path', { d: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z' }],
        ['circle', { cx: 12, cy: 12, r: 3 }]
      ],
      question: [
        ['circle', { cx: 12, cy: 12, r: 10 }],
        ['path', { d: 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3' }],
        ['path', { d: 'M12 17h.01' }]
      ],
      // 👇 Icon mới thêm
      refresh: [
        ['path', { d: 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8' }],
        ['path', { d: 'M21 3v5h-5' }]
      ],
      refresh: [
        ['path', { d: 'M20.5 12.7A8.5 8.5 0 1 1 18 6' }],
        ['path', { d: 'M18 2v4h-4' }]
      ],
      send: [
        ['line', { x1: 22, y1: 2, x2: 11, y2: 13 }],
        ['polygon', { points: '22 2 15 22 11 13 2 9 22 2' }]
      ],
      image: [
        ['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2, ry: 2 }],
        ['circle', { cx: 8.5, cy: 8.5, r: 1.5 }],
        ['polyline', { points: '21 15 16 10 5 21' }]
      ],
      smile: [
        ['circle', { cx: 12, cy: 12, r: 10 }],
        ['path', { d: 'M8 14s1.5 2 4 2 4-2 4-2' }],
        ['line', { x1: 9, y1: 9, x2: 9.01, y2: 9 }],
        ['line', { x1: 15, y1: 9, x2: 15.01, y2: 9 }]
      ],
      'chevrons-left': [
        ['polyline', { points: '11 17 6 12 11 7' }],
        ['polyline', { points: '18 17 13 12 18 7' }]
      ],
      'chevrons-right': [
        ['polyline', { points: '13 17 18 12 13 7' }],
        ['polyline', { points: '6 17 11 12 6 7' }]
      ],
    }
    return h('svg', { width: this.size || 18, height: this.size || 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, (drawings[this.name] || []).map(([tag, attrs], index) => h(tag, { ...attrs, key: index })))
  },
  props: { name: { type: String, required: true }, size: { type: [Number, String], default: 18 } },
}
</script>
