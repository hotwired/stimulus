import { describe, it } from "vitest"
import { Assert } from "./assert"

export { Assert }

export class TestCase {
  readonly assert: Assert

  static defineModule(moduleName: string = this.name) {
    describe(moduleName, () => {
      this.manifest.forEach(([type, name]) => {
        type = this.shouldSkipTest(name) ? "skip" : type
        const test = this.getTest(name)

        if (type == "skip") {
          it.skip(name, test)
        } else if (type == "todo") {
          // QUnit's `todo` expects the test to fail until it's implemented
          it.fails(name, test)
        } else {
          it(name, test)
        }
      })
    })
  }

  static getTest(testName: string) {
    return async () => this.runTest(testName, new Assert())
  }

  static runTest(testName: string, assert: Assert) {
    const testCase = new this(assert)
    return testCase.runTest(testName)
  }

  static shouldSkipTest(_testName: string): boolean {
    return false
  }

  static get manifest() {
    return this.testPropertyNames.map((name) => [name.slice(0, 4), name.slice(5)])
  }

  static get testNames(): string[] {
    return this.manifest.map(([_type, name]) => name)
  }

  static get testPropertyNames(): string[] {
    return Object.getOwnPropertyNames(this.prototype).filter((name) => name.match(/^(skip|test|todo) /))
  }

  constructor(assert: Assert) {
    this.assert = assert
  }

  async runTest(testName: string) {
    try {
      await this.setup()
      await this.runTestBody(testName)
    } finally {
      await this.teardown()
    }
  }

  async runTestBody(testName: string) {
    const testCase = (this as any)[`test ${testName}`] || (this as any)[`todo ${testName}`]
    if (typeof testCase == "function") {
      return testCase.call(this)
    } else {
      return Promise.reject(`test not found: "${testName}"`)
    }
  }

  async setup() {
    // Override this method in your subclass to prepare your test environment
  }

  async teardown() {
    // Override this method in your subclass to clean up your test environment
  }
}
