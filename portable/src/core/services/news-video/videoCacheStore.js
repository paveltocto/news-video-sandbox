// Videos precargados en Cache Storage.

export const CACHE_NAME = 'smc-news-videos-v1'

export function createVideoCacheStore({ getCaches }) {
  const open = () => getCaches().open(CACHE_NAME)

  return {
    async open() {},
    async match(url) {
      return (await open()).match(url)
    },
    /** @returns {Promise<boolean>} hay lugar para descargar `job` */
    async reserve() {
      return true
    },
    /** @returns {Promise<boolean>} quedó guardado */
    async save(job, response) {
      await (await open()).put(job.url, response)
      return true
    },
    record() {},
    touch() {},
    async remove(url) {
      await (await open()).delete(url)
    },
    setCurrentDay() {},
    async clear() {
      await getCaches().delete(CACHE_NAME)
    }
  }
}
