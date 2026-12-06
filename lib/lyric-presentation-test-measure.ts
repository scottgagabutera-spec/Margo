import type { TextMeasureFn } from './moment-export/layout/types.ts'

/** Deterministic width for layout unit tests — scales linearly with font size. */
export function deterministicLoraMeasure(charWidthAt16 = 7.2): TextMeasureFn {
  return (text, font) => {
    const m = font.match(/(\d+(?:\.\d+)?)px/)
    const size = m ? Number(m[1]) : 16
    return text.length * charWidthAt16 * (size / 16)
  }
}