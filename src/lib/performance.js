export function prefersLowPower() {
  if (typeof navigator === 'undefined') return false

  const cores = navigator.hardwareConcurrency
  const memory = navigator.deviceMemory

  return (Number.isFinite(cores) && cores <= 4)
    || (Number.isFinite(memory) && memory <= 4)
    || navigator.connection?.saveData === true
}
