/** Fired when the signed-in viewer's founding program row or badge changes. */
export const MARGO_FOUNDING_PROGRAM_CHANGED_EVENT = 'margo:founding-program-changed'

export function dispatchFoundingProgramChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(MARGO_FOUNDING_PROGRAM_CHANGED_EVENT))
}