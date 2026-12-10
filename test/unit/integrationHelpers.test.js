// Piezas que reducen las ediciones en el front.
import Vue from 'vue'
import NewsVideoSection from '@/modules/News/Components/NewsVideoSection'
import NewsVideoField from '@/modules/News/Components/NewsVideoField'
import newsVideoListMixin from '@/modules/News/Mixins/newsVideoListMixin'
import { videoPreloadMixin } from '@/core/mixins/news-video/videoPreloadMixin'
import { appendNewsVideo } from '@/core/utils/news-video/newsFormData'
import { VIDEO_ERROR_KEYS, VIDEO_FILE_UPLOAD_ERRORS } from '@/core/utils/news-video/errorKeys'
import { mountFront } from '../support/front'

describe('appendNewsVideo', () => {
  it.each([
    ['sin cambios', {}, null],
    ['video nuevo', { videoMediaId: 'vid_1' }, 'vid_1'],
    ['eliminado', { videoMediaId: null }, '']
  ])('%s', (_, news, expected) => {
    const formData = new FormData()
    expect(appendNewsVideo(formData, news)).toBe(formData)
    expect(formData.get('videoMediaId')).toBe(expected)
  })
})

describe('NewsVideoSection', () => {
  let wrapper
  afterEach(() => wrapper.destroy())

  it('guarda el video en la noticia y avisa a quien la vigila en profundidad', async () => {
    // Igual que FormDirtyStateMixin: vigila `formDirtyState.currentData`, la misma noticia.
    const news = Vue.observable({ title: 'a' })
    const form = Vue.observable({ currentData: news })
    const changed = jest.fn()
    new Vue().$watch(() => form.currentData, changed, { deep: true })
    wrapper = mountFront(NewsVideoSection, { propsData: { news } })
    wrapper.findComponent(NewsVideoField).vm.$emit('input', { videoMediaId: 'v1', video: null })
    await Vue.nextTick()
    expect(news).toMatchObject({ videoMediaId: 'v1', video: null })
    expect(changed).toHaveBeenCalled()
  })

  it('expone busy mientras el campo sube', async () => {
    wrapper = mountFront(NewsVideoSection, { propsData: { news: {} } })
    wrapper.findComponent(NewsVideoField).vm.$emit('busy', true)
    expect(wrapper.vm.busy).toBe(true)
  })
})

describe('newsVideoListMixin', () => {
  it('registra sus componentes, filtra y vuelve a la página 1', async () => {
    const changePage = jest.fn()
    const vm = new Vue({ mixins: [newsVideoListMixin], methods: { changePage } })
    expect(Object.keys(newsVideoListMixin.components)).toEqual([
      'NewsVideoFilter',
      'NewsVideoPreviewButton'
    ])
    expect(vm.videoParams()).toEqual({})
    vm.onlyWithVideo = true
    await Vue.nextTick()
    expect(vm.videoParams()).toEqual({ hasVideo: true })
    expect(changePage).toHaveBeenCalledWith(1)
  })
})

describe('videoPreloadMixin', () => {
  const makeService = () => {
    const service = { isEnabled: false }
    service.enable = jest.fn(() => (service.isEnabled = true))
    service.disable = jest.fn(() => (service.isEnabled = false))
    service.setCurrentDay = jest.fn()
    service.abortRound = jest.fn()
    return service
  }
  const page = (options, data = {}) =>
    new Vue({
      mixins: [videoPreloadMixin(options)],
      data: () => ({
        competitionId: 7,
        readOnly: false,
        timelineStatus: { tradingRound: { id: 1, day: 3 } },
        ...data
      })
    })

  it('enciende, sigue el día y aborta el round anterior', async () => {
    const service = makeService()
    const vm = page({ profile: 'board', service })
    expect(service.enable).toHaveBeenCalledWith({ profile: 'board', competitionId: 7 })
    expect(service.setCurrentDay).toHaveBeenLastCalledWith(1, 3)

    vm.timelineStatus.tradingRound.day = 4
    await Vue.nextTick()
    expect(service.setCurrentDay).toHaveBeenLastCalledWith(1, 4)
    expect(service.abortRound).not.toHaveBeenCalled()

    vm.timelineStatus.tradingRound = { id: 2, day: 1 }
    await Vue.nextTick()
    expect(service.abortRound).toHaveBeenCalledWith(1)
    expect(service.setCurrentDay).toHaveBeenLastCalledWith(2, 1)

    vm.competitionId = 8
    await Vue.nextTick()
    expect(service.enable).toHaveBeenLastCalledWith({ profile: 'board', competitionId: 8 })

    vm.$destroy()
    expect(service.disable).toHaveBeenCalled()
  })

  it('no enciende si `when` es falso, ni falla sin round', () => {
    const service = makeService()
    page({ profile: 'portfolio', service, when: vm => !vm.readOnly }, { readOnly: true })
    expect(service.enable).not.toHaveBeenCalled()
    page({ profile: 'board', service }, { timelineStatus: { tradingRound: {} } })
    expect(service.setCurrentDay).not.toHaveBeenCalled()
  })

  it('por defecto usa el servicio compartido', () => {
    const vm = page({ profile: 'board', when: () => false })
    vm.$destroy()
  })
})

it('VIDEO_FILE_UPLOAD_ERRORS cubre todas las claves', () => {
  expect(Object.values(VIDEO_FILE_UPLOAD_ERRORS)).toEqual(Object.values(VIDEO_ERROR_KEYS))
})
