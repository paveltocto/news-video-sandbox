// Expone los validadores reales (sin fakes) para probarlos en Chrome.
import { validateNewsVideoFile } from '../../src/news-video/validators'
import { translate } from '../../src/news-video/messages'

window.NewsVideo = { validateNewsVideoFile, translate }
