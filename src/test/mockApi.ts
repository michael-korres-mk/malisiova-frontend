import { vi } from 'vitest'
import api from '@/lib/api'

/**
 * Answers GET requests of the (mocked) API module by path; anything else fails loudly. Use in files that mock
 * '@/lib/api' with vi.fn() methods.
 */
export function answerGets(responses: Record<string, unknown>) {
  vi.mocked(api.get).mockImplementation(path =>
    path in responses ? Promise.resolve({ data: responses[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))
}
