/** In-app copy for founding_creator notifications (data.body). */
export const FOUNDING_CREATOR_MESSAGES: Record<string, string> = {
  welcome:
    'Welcome to Founding Creators. Share a lyric each week and help shape Margo. We are glad you are here.',
  reactivated:
    'Welcome back to Founding Creators. Your program is active again. Share a lyric this week when you are ready.',
  program_ended:
    'Your Founding Creator membership has ended. You can keep using Margo, and you can reach out anytime if you have questions.',
  milestone_25: 'You are a quarter of the way there. One lyric this week still counts.',
  milestone_50: 'Halfway through your founding term — keep going, your voice matters.',
  milestone_75: 'Three quarters done. You are so close to sealing your founder chapter.',
  sealed:
    'You sealed your Founding Creator term. Thank you for showing up — your badge stays with you.',
  /** Separate from welcome; key monthly_YYYY-MM fires at most once per UTC month. */
  monthly: 'New month, fresh week — drop a lyric when inspiration hits.',
  nudge: 'We miss your lyrics. Even one line this week keeps your founder momentum alive.',
}