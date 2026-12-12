import type { ActionEvent } from "../../../core/action_event"
import { Controller } from "../../../core/controller"
import { ControllerTestCase } from "../../cases/controller_test_case"

class MissingHandlerController extends Controller {
  calls: { methodName: string; event: ActionEvent; currentTarget: EventTarget | null }[] = []
  order: string[] = []
  rejection = new Error("missing action rejected")
  notCallable = 42
  undefinedHandler = undefined

  get nonCallableGetter() {
    return undefined
  }

  actionHandlerMissing(methodName: string, event: ActionEvent) {
    this.calls.push({ methodName, event, currentTarget: event.currentTarget })
    this.order.push(methodName)

    if (methodName === "reject") {
      const result = Promise.resolve().then(() => {
        this.order.push("rejected")
        throw this.rejection
      })
      // Keep the rejection from reaching the browser if Stimulus fails to observe the returned promise.
      void result.catch(() => {})
      return result
    }
  }

  next() {
    this.order.push("next")
  }
}

export default class ActionHandlerMissingTests extends ControllerTestCase(MissingHandlerController) {
  reports: { error: Error; message: string; detail: object }[] = []

  fixtureHTML = `
    <div data-controller="test">
      <button id="missing" data-action="mousedown->test#iAmMissing" data-test-count-param="42"></button>
      <button id="async" data-action="click->test#reject click->test#next"></button>
      <button id="noncallable" data-action="click->test#notCallable click->test#undefinedHandler click->test#nonCallableGetter"></button>
    </div>
    <button id="plain" data-controller="plain" data-action="click->plain#absent"></button>
  `

  setupApplication() {
    super.setupApplication()
    this.application.register("plain", Controller)
    this.application.handleError = (error, message, detail) => {
      this.reports.push({ error, message, detail })
    }
  }

  async "test a missing handler receives the method name and the original event with action parameters"() {
    const element = this.findElement("#missing")
    const event = await this.triggerEvent(element, "mousedown")

    this.assert.strictEqual(this.controller.calls.length, 1)
    const [call] = this.controller.calls
    this.assert.strictEqual(call.methodName, "iAmMissing")
    this.assert.strictEqual(call.event, event)
    this.assert.strictEqual(call.currentTarget, element)
    this.assert.deepEqual(call.event.params, { count: 42 })
    this.assert.deepEqual(this.reports, [])
  }

  async "test a rejected missing handler is reported without delaying subsequent actions"() {
    const element = this.findElement("#async")
    const event = new MouseEvent("click")

    element.dispatchEvent(event)
    this.assert.deepEqual(this.controller.order, ["reject", "next"])

    await this.nextFrame
    this.assert.deepEqual(this.controller.order, ["reject", "next", "rejected"])
    this.assert.strictEqual(this.reports.length, 1)
    const [report] = this.reports
    this.assert.strictEqual(report.error, this.controller.rejection)
    this.assert.strictEqual(report.message, 'Error invoking action "click->test#reject"')
    this.assert.deepEqual(report.detail, {
      identifier: "test",
      controller: this.controller,
      element: this.controller.element,
      index: 0,
      event,
    })
  }

  async "test a missing handler without a fallback still reports the original error"() {
    const element = this.findElement("#plain")
    const controller = this.application.getControllerForElementAndIdentifier(element, "plain")
    const event = await this.triggerEvent(element, "click")

    this.assert.strictEqual(this.reports.length, 1)
    const [report] = this.reports
    this.assert.strictEqual(report.error.message, 'Action "click->plain#absent" references undefined method "absent"')
    this.assert.strictEqual(report.message, 'Error invoking action "click->plain#absent"')
    this.assert.deepEqual(report.detail, { identifier: "plain", controller, element, index: 0, event })
  }

  async "test existing non-callable properties still report errors without invoking the fallback"() {
    await this.triggerEvent("#noncallable", "click")

    this.assert.deepEqual(this.controller.calls, [])
    this.assert.deepEqual(
      this.reports.map(({ error }) => error.message),
      ["notCallable", "undefinedHandler", "nonCallableGetter"].map(
        (name) => `Action "click->test#${name}" references undefined method "${name}"`
      )
    )
  }
}
