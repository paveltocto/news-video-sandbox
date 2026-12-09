// Fixtures tomados literalmente del documento funcional.

export const uploadResponse = Object.freeze({
  mediaId: 'media-0001',
  url: 'https://cdn.example.test/videos/8f3a2c01e1.mp4',
  sizeBytes: 8734120,
  durationMs: 14800,
  width: 1280,
  height: 720,
  hasAudio: true
})

export const selectedVideoDay4 = Object.freeze({
  newsId: 812,
  url: 'https://cdn.example.test/videos/4b7d90a2.mp4',
  sizeBytes: 8734120,
  durationMs: 10000,
  width: 1280,
  height: 720,
  hasAudio: true,
  posterUrl: null
})

export const newsOfDay4 = Object.freeze({
  day: 4,
  newsletter: [],
  newsAlert: null,
  selectedVideo: selectedVideoDay4
})

export const roundPayload = Object.freeze({
  roundId: 123,
  status: 'IN_PROGRESS',
  currentDay: 3,
  currentDaySeconds: 41,
  secondsPerDay: 60,
  numberOfDays: 10,
  dayVideos: [
    { day: 4, durationMs: 10000 },
    { day: 6, durationMs: 14800 }
  ],
  videoPhaseRemainingMs: 0,
  hasPendingVideos: true
})

/** Construye un `video` de noticia válido con overrides. */
let videoSeq = 0
export function makeVideo ({ id, ...overrides } = {}) {
  const key = id || `v${++videoSeq}`
  return {
    url: `https://cdn.example.test/videos/${key}.mp4`,
    sizeBytes: 8734120,
    durationMs: 10000,
    width: 1280,
    height: 720,
    hasAudio: true,
    posterUrl: null,
    ...overrides
  }
}

/** Construye una noticia del template/competencia. */
export function makeNews (id, video = null, extra = {}) {
  return { id, title: `Noticia ${id}`, body: `Texto de la noticia ${id}`, video, ...extra }
}
