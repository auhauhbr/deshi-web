import entries from './catalogMedia.json' with { type: 'json' }

const byId = new Map(entries.map(entry => [entry.id, entry]))

function reviewedMedia(id, name) {
  const entry = byId.get(id)
  return entry?.name === name ? entry : undefined
}

export function sessionActivityMedia(activity) {
  // Um snapshot preenchido tem prioridade. A lista revisada só atende ao mesmo ID e nome histórico.
  if (activity.midiaUrl?.trim()) return activity.midiaUrl
  return reviewedMedia(activity.activityId, activity.nome)?.url
}

export function catalogMediaCredits(activity) {
  if (activity.origem !== 'PADRAO' || !activity.midiaUrl) return undefined
  const entry = reviewedMedia(activity.id, activity.nome)
  try {
    return entry?.url === new URL(activity.midiaUrl, 'https://deshi.invalid').pathname ? entry : undefined
  } catch {
    return undefined
  }
}
