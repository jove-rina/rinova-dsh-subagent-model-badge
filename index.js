/**
 * Host half of the subagent model badge.
 *
 * Projects the model a Session is actually using into the client-visible
 * `subagentModel` projection. Every conversation — the main Agent and each
 * subagent conversation opened from the header catalog — is a Session, so the
 * same badge answers "which model is this child running".
 *
 * Sources, in precedence order:
 * 1. `request/header`: the effective provider/model/reasoning effort the loop
 *    recorded for the latest model request. This includes routes a subagent
 *    inherited from its parent, which no `model/selection` event records.
 * 2. `subagent/descriptor`: the route declared when a subagent child was
 *    created, used only until its first request header lands.
 *
 * The projection is host-computed and wire-visible; the Client half renders it.
 */

/** Client-visible projection key owned by this plugin. */
const KEY = 'subagentModel'

/**
 * Structural schema stub: the projection registry only calls `parse` on the
 * state and view schemas, so a validating library is unnecessary here.
 */
const passthrough = { parse: value => value }

/** State before any source supplied a route. */
const EMPTY = Object.freeze({ provider: null, model: null, effort: null, source: null })

/** Memoized wire views keyed by the immutable state object. */
const views = new WeakMap()

/**
 * Reduce one committed Session event into the next route state.
 * @param state - route state covering every earlier event.
 * @param event - the next committed Session event.
 * @returns the next state, or the same reference when the event is irrelevant.
 */
function fold(state, event) {
  if (event.type === 'request/header') {
    const config = event.data?.header?.config
    if (typeof config?.provider !== 'string' || typeof config.model !== 'string') return state
    const effort = typeof config.reasoningEffort === 'string' ? config.reasoningEffort : null
    if (state.provider === config.provider && state.model === config.model
      && state.effort === effort && state.source === 'request') return state
    return { provider: config.provider, model: config.model, effort, source: 'request' }
  }
  if (event.type === 'subagent/descriptor') {
    // A recorded request is authoritative for the rest of the Session's life.
    if (state.source === 'request') return state
    const data = event.data ?? {}
    const provider = typeof data.agentProvider === 'string' ? data.agentProvider : null
    const model = typeof data.agentModel === 'string' ? data.agentModel : null
    const effort = typeof data.agentReasoningEffort === 'string' ? data.agentReasoningEffort : null
    if (provider === null && model === null) return state
    if (state.provider === provider && state.model === model
      && state.effort === effort && state.source === 'descriptor') return state
    return { provider, model, effort, source: 'descriptor' }
  }
  return state
}

/**
 * Project one state into its client wire value, reusing the object identity
 * for an unchanged state so the change feed stays quiet.
 * @param state - route state.
 * @returns the wire view, or null while no route is known.
 */
function view(state) {
  let value = views.get(state)
  if (value === undefined) {
    value = state.provider === null && state.model === null
      ? null
      : { provider: state.provider, model: state.model, effort: state.effort, source: state.source }
    views.set(state, value)
  }
  return value
}

/** Required Host service: the projection registry that serves client values. */
export const inject = ['sessionProjections']

/**
 * Register the route projection on this plugin's fiber.
 * @param ctx - Host plugin context.
 */
export async function apply(ctx) {
  await ctx.sessionProjections.register({
    key: KEY,
    stateVersion: 1,
    stateSchema: passthrough,
    init: () => EMPTY,
    apply: fold,
    wire: {
      // Included in Session summaries so a parent conversation can label every
      // child from the session list without opening each child.
      summary: true,
      viewSchema: passthrough,
      view,
    },
  })
}
