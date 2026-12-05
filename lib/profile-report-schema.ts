export function isProfileReportSchemaError(message: string, code?: string): boolean {
  const m = `${code ?? ''} ${message}`.toLowerCase()
  return (
    m.includes('profile_reports') ||
    m.includes('target_user_id') ||
    m.includes('42p01') ||
    m.includes('42703') ||
    m.includes('pgrst204') ||
    m.includes('schema cache')
  )
}