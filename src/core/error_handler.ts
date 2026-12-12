export interface ErrorHandler {
  handleError(error: Error, message: string, detail: object): void
}

export function promiseForResult(result: unknown): Promise<unknown> | undefined {
  if (result != null && (typeof result == "object" || typeof result == "function")) {
    return Promise.resolve(result)
  }
}
