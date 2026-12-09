// Doble de la conexión SignalR del front (`connection.on` / `connection.invoke`).
// Cada pantalla (Big Screen, lobby) tiene su propio hub; el MockCompetitionServer
// los conoce a todos y les emite eventos como hace el grupo del round.

export class MockCompetitionHub {
  constructor ({ name = 'client' } = {}) {
    this.name = name
    this.handlers = new Map() // evento -> Set(handler)
    this.server = null
    this.connected = false
    this.received = [] // registro de eventos recibidos, útil en tests
  }

  /** API del cliente, igual que SignalR. */
  on (event, handler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set())
    this.handlers.get(event).add(handler)
  }

  off (event, handler) {
    const set = this.handlers.get(event)
    if (!set) return
    if (handler) set.delete(handler)
    else set.clear()
  }

  /** Cliente -> servidor. Devuelve una promesa como SignalR. */
  async invoke (method, ...args) {
    if (!this.connected || !this.server) throw new Error(`Hub ${this.name} desconectado`)
    return this.server.handleInvoke(this, method, args)
  }

  /** Servidor -> cliente. Lo llama solo el MockCompetitionServer. */
  deliver (event, ...args) {
    if (!this.connected) return
    this.received.push({ event, args })
    const set = this.handlers.get(event)
    if (!set) return
    for (const handler of [...set]) handler(...args)
  }

  connect (server) {
    this.server = server
    this.connected = true
    server.attach(this)
  }

  /** Simula una caída del socket. */
  disconnect () {
    this.connected = false
    if (this.server) this.server.detach(this)
  }

  eventsOf (event) {
    return this.received.filter(r => r.event === event).map(r => r.args)
  }
}
