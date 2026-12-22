/** Calls the API from the browser. Always throws an Error whose message is the error code. */
export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(data instanceof Blob ? { headers: { 'content-type': data.type }, body: data } : data !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }),
    })
  } catch {
    throw new Error('network')
  }
  const json = await response.json().catch(() => ({ error: 'server' }))
  if (!response.ok) throw new Error(json.error ?? 'server')
  return json as T
}
export const codeOf = (error: unknown) => (error instanceof Error ? error.message : 'server')
