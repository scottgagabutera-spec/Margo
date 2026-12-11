'use client'

import type { CSSProperties, ReactNode } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'

const rowBase: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  minHeight: 44,
  fontFamily: UI_FONT,
  fontSize: TYPE.secondary,
  color: 'var(--text)',
  cursor: 'pointer',
}

export function MargoPromoteCheckbox({
  checked,
  disabled,
  onChange,
  label,
  id,
  highlight,
}: {
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
  label: ReactNode
  id?: string
  highlight?: boolean
}) {
  const boxId = id || undefined
  return (
    <label
      htmlFor={boxId}
      style={{
        ...rowBase,
        opacity: disabled ? 0.5 : 1,
        alignItems: 'flex-start',
        border: highlight ? '1px solid var(--gold-border)' : '1px solid transparent',
        borderRadius: 10,
        padding: highlight ? '8px 10px' : '4px 0',
        boxSizing: 'border-box',
      }}
    >
      <input
        id={boxId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: 'hidden',
          clip: 'rect(0,0,0,0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      />
      <span
        aria-hidden
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          border: `2px solid ${checked ? 'var(--gold)' : 'var(--border)'}`,
          background: checked ? 'var(--gold-faint)' : 'transparent',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          marginTop: 2,
        }}
      >
        {checked ? (
          <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden>
            <path d="M3 7.2 5.6 9.8 11 4.4" stroke="var(--gold)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : null}
      </span>
      <span style={{ flex: 1, lineHeight: 1.45 }}>{label}</span>
    </label>
  )
}

export function MargoPromoteSwitch({
  checked,
  disabled,
  dimmed,
  onChange,
  label,
  id,
}: {
  checked: boolean
  disabled?: boolean
  /** Account-level off (e.g. Duet disabled in TikTok app). */
  dimmed?: boolean
  onChange: (next: boolean) => void
  label: ReactNode
  id?: string
}) {
  const faded = disabled && dimmed
  return (
    <label
      htmlFor={id}
      style={{
        ...rowBase,
        justifyContent: 'space-between',
        opacity: faded ? 0.4 : disabled ? 0.5 : 1,
      }}
    >
      <span style={{ flex: 1, paddingRight: 8, lineHeight: 1.45 }}>{label}</span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: 'hidden',
          clip: 'rect(0,0,0,0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      />
      <span
        aria-hidden
        style={{
          width: 44,
          height: 26,
          borderRadius: 999,
          border: `1px solid ${checked ? 'var(--gold-border)' : 'var(--border)'}`,
          background: checked ? 'var(--gold-faint)' : 'var(--surface-raised)',
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 3,
            left: checked ? 22 : 3,
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: checked ? 'var(--gold)' : 'var(--text-muted)',
            transition: 'left 160ms var(--ease-out)',
          }}
        />
      </span>
    </label>
  )
}

export function MargoPromoteRadio({
  checked,
  disabled,
  onChange,
  label,
  name,
}: {
  checked: boolean
  disabled?: boolean
  onChange: () => void
  label: string
  name: string
}) {
  return (
    <label
      style={{
        ...rowBase,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: 'hidden',
          clip: 'rect(0,0,0,0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      />
      <span
        aria-hidden
        style={{
          width: 20,
          height: 20,
          borderRadius: '50%',
          border: `2px solid ${checked ? 'var(--gold)' : 'var(--border)'}`,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {checked ? (
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--gold)' }} />
        ) : null}
      </span>
      <span>{label}</span>
    </label>
  )
}