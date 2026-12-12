import { expect } from "vitest"

type ThrowsExpectation = RegExp | string | Function | { name?: string; message?: string }

// A QUnit-compatible assertion API on top of Vitest's `expect`, so the test
// modules can keep calling `this.assert.*` unchanged.
export class Assert {
  ok(state: any, message?: string) {
    expect(state, message).toBeTruthy()
  }

  notOk(state: any, message?: string) {
    expect(state, message).toBeFalsy()
  }

  equal(actual: any, expected: any, message?: string) {
    // QUnit's `equal` uses loose (==) equality
    if (actual != expected) {
      expect(actual, message).toBe(expected)
    }
  }

  strictEqual<T>(actual: T, expected: T, message?: string) {
    expect(actual, message).toBe(expected)
  }

  deepEqual<T>(actual: T, expected: T, message?: string) {
    expect(actual, message).toEqual(expected)
  }

  throws(block: () => any, expected?: ThrowsExpectation | string, message?: string) {
    if (typeof expected == "string" && message === undefined) {
      message = expected
      expected = undefined
    }

    let error: any
    try {
      block()
    } catch (caught) {
      error = caught
    }

    expect(error, message ?? "expected function to throw").toBeDefined()

    if (expected instanceof RegExp) {
      expect(String(error), message).toMatch(expected)
    } else if (typeof expected == "function") {
      expect(error, message).toBeInstanceOf(expected)
    } else if (expected && typeof expected == "object") {
      expect(error, message).toMatchObject(expected)
    }
  }

  raises(block: () => any, expected?: ThrowsExpectation | string, message?: string) {
    this.throws(block, expected, message)
  }

  pushResult({ result, actual, expected, message }: { result: boolean; actual: any; expected: any; message?: string }) {
    if (!result) {
      expect(actual, message).toEqual(expected)
    }
  }
}
