// Enciende la precarga en una página. Necesita `competitionId` y `timelineStatus`, que ya
// tienen RightScreen y PortfolioPage; así no hay que tocar ws-competition-timeline.js.
import { VideoPreloadService } from '@/core/services/news-video/VideoPreloadService'

/**
 * @param {Object} options
 * @param {'board'|'portfolio'} options.profile
 * @param {(vm) => boolean} [options.when]  p. ej. no en la vista de solo lectura
 */
export function videoPreloadMixin({ profile, when = () => true, service = VideoPreloadService }) {
  const enable = vm => {
    if (!when(vm)) return service.disable()
    service.enable({ profile, competitionId: vm.competitionId })
    setCurrentDay(vm)
  }
  const setCurrentDay = vm => {
    const round = vm.timelineStatus.tradingRound
    if (service.isEnabled && round && round.id) service.setCurrentDay(round.id, round.day)
  }

  return {
    computed: {
      videoRoundId() {
        const round = this.timelineStatus.tradingRound
        return round && round.id
      },
      videoDayKey() {
        const round = this.timelineStatus.tradingRound
        return round && round.id ? `${round.id}|${round.day}` : null
      }
    },
    watch: {
      competitionId() {
        enable(this)
      },
      videoRoundId(_, previous) {
        if (previous) service.abortRound(previous)
      },
      videoDayKey() {
        setCurrentDay(this)
      }
    },
    created() {
      enable(this)
    },
    beforeDestroy() {
      service.disable()
    }
  }
}
