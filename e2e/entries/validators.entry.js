// Expone los validadores reales (sin fakes) para probarlos en Chrome.
import { validateNewsVideoFile } from '@/core/utils/news-video/validators'
import { MESSAGES_ES } from '../../src/i18n/messages.es'

window.NewsVideo = { validateNewsVideoFile, translate: key => MESSAGES_ES[key] }
