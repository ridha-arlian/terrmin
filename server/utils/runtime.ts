export function getRuntimeEnv(event: any): any | null {
  const env = event?.context?.cloudflare?.env
  if (env && typeof env === 'object') return env
  return null
}
