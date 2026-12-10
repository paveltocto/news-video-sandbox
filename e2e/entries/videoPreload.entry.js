// El servicio real con fetch, Cache Storage y localStorage de Chrome.
import { VideoPreloadService } from '@/core/services/news-video/VideoPreloadService'

window.preload = VideoPreloadService
