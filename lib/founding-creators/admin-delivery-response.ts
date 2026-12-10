import {
  isFoundingDeliveryAlreadyDelivered,
  isFoundingDeliveryOk,
  type FoundingLifecycleDeliveryResult,
} from './lifecycle-delivery.ts'

export type FoundingAdminLifecycle =
  | 'first_activation'
  | 'reactivation'
  | 'ended'

function lifecycleLabel(lifecycle: FoundingAdminLifecycle): string {
  if (lifecycle === 'ended') return 'Ending Founding membership'
  if (lifecycle === 'reactivation') return 'Reactivating Founding membership'
  return 'Activating Founding membership'
}

function channelLine(label: string, status: string): string {
  return `${label}: ${status}`
}

/** Human-readable outcome for admin UI (independent DM vs notification channels). */
export function formatFoundingAdminDeliveryMessage(
  lifecycle: FoundingAdminLifecycle,
  delivery: FoundingLifecycleDeliveryResult,
): { complete: boolean; message: string } {
  const complete = isFoundingDeliveryOk(delivery)
  const prefix = lifecycleLabel(lifecycle)

  if (complete && isFoundingDeliveryAlreadyDelivered(delivery)) {
    return {
      complete: true,
      message: `${prefix} — Hub message and notification were already delivered for this cycle. You can retry safely; nothing was duplicated.`,
    }
  }

  if (complete) {
    const parts = [
      channelLine('DM', delivery.message),
      channelLine('Notification', delivery.notification),
    ]
    return {
      complete: true,
      message: `${prefix} complete. ${parts.join('. ')}.`,
    }
  }

  const parts = [
    channelLine('DM', delivery.message),
    channelLine('Notification', delivery.notification),
  ]
  return {
    complete: false,
    message: `${prefix} — delivery is incomplete (${parts.join('; ')}). Retry this action to finish without changing membership status.`,
  }
}