import { createElement } from 'react'
import { Activity, CircleDot, Dumbbell, Flame, Timer, Waves, Wind } from 'lucide-react'

const modalities = new Map([
  ['musculacao', Dumbbell],
  ['yoga', Wind],
  ['muay thai', Flame],
  ['boxe', Timer],
  ['tenis', CircleDot],
  ['natacao', Waves],
  ['crossfit', Activity],
])

const catalogPrefix = 'd1b10e90-8d5c-4ad3-9d68-00000000000'
const iconsById = new Map([...modalities.values()].map((Icon, index) => [catalogPrefix + (index + 1), Icon]))

export default function ModalityIcon({ modalityId, modalityName, ...props }) {
  const name = modalityName?.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  return createElement(modalities.get(name) || iconsById.get(modalityId) || Activity, { ...props, 'aria-hidden': true })
}
