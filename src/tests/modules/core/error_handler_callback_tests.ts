import { Application } from "../../../core/application"
import { Controller } from "../../../core/controller"
import { ApplicationTestCase } from "../../cases/application_test_case"

type HandledError = { error: Error; message: string; detail: any }

class CollectingApplication extends Application {
  handled: HandledError[] = []

  handleError(error: Error, message: string, detail: object) {
    this.handled.push({ error, message, detail })
  }
}

const log: string[] = []

class TargetsController extends Controller {
  static targets = ["item"]

  connect() {
    log.push(`connect ${this.element.id}`)
  }

  clicked() {
    log.push(`click ${this.element.id}`)
  }

  itemTargetConnected(element: Element) {
    log.push(`connected ${element.id}`)
    if (element.hasAttribute("data-throw")) throw new Error(`connected ${element.id}`)
  }

  itemTargetDisconnected(element: Element) {
    log.push(`disconnected ${element.id}`)
    throw new Error(`disconnected ${element.id}`)
  }
}

class ValuesController extends Controller {
  static values = { count: Number, config: Object }

  connect() {
    log.push(`connect ${this.element.id}`)
  }

  countValueChanged(value: number) {
    if (value) throw new Error(`count ${value}`)
  }

  configValueChanged() {}
}

class OutletsController extends Controller {
  static outlets = ["item"]

  itemOutletConnected(_outlet: Controller, element: Element) {
    throw new Error(`outlet connected ${element.id}`)
  }

  itemOutletDisconnected(_outlet: Controller, element: Element) {
    throw new Error(`outlet disconnected ${element.id}`)
  }
}

class CallbackGetterController extends Controller {
  static targets = ["item"]
  static values = { count: Number }

  get countValueChanged() {
    throw new Error("reading the value callback")
  }

  get itemTargetConnected() {
    throw new Error("reading the target callback")
  }

  connect() {
    log.push("connect getter")
  }
}

class AsyncCallbacksController extends Controller {
  static targets = ["item"]
  static outlets = ["item"]
  static values = { count: Number }

  readonly valueError = new TypeError("async count callback")
  readonly targetConnectedError = new Error("async target connected callback")
  readonly targetDisconnectedError = new Error("async target disconnected callback")
  readonly outletConnectedError = new Error("async outlet connected callback")
  readonly outletDisconnectedError = new Error("async outlet disconnected callback")

  countValueChanged(value: number) {
    if (value) return rejectCallback(this.valueError)
  }

  itemTargetConnected() {
    return rejectCallback(this.targetConnectedError)
  }

  itemTargetDisconnected() {
    return rejectCallback(this.targetDisconnectedError)
  }

  itemOutletConnected() {
    return rejectCallback(this.outletConnectedError)
  }

  itemOutletDisconnected() {
    return rejectCallback(this.outletDisconnectedError)
  }
}

function rejectCallback(error: Error) {
  const result = Promise.resolve().then(() => {
    throw error
  })
  // Keep the rejection from reaching the browser if Stimulus fails to observe the returned promise.
  void result.catch(() => {})
  return result
}

export default class ErrorHandlerCallbackTests extends ApplicationTestCase {
  setupApplication() {
    log.length = 0
    this.application = new CollectingApplication(this.fixtureElement, this.schema)
    this.application.register("targets", TargetsController)
    this.application.register("values", ValuesController)
    this.application.register("outlets", OutletsController)
    this.application.register("item", Controller)
    this.application.register("getter", CallbackGetterController)
    this.application.register("async-callbacks", AsyncCallbacksController)
  }

  async "test an error in a target connected callback does not stop the controller from connecting"() {
    await this.renderFixture(`
      <div data-controller="targets" id="host">
        <div data-targets-target="item" id="a" data-throw></div>
        <div data-targets-target="item" id="b"></div>
      </div>
      <div data-controller="targets" id="sibling"></div>
    `)

    this.assert.deepEqual(log, ["connected a", "connected b", "connect host", "connect sibling"])
    this.assertHandled([['Error invoking "itemTargetConnected"', "connected a", "targets"]])
    const host = this.findElement("#host")
    const [{ detail }] = this.handled
    this.assert.strictEqual(detail.element, host)
    this.assert.strictEqual(detail.controller, this.application.getControllerForElementAndIdentifier(host, "targets"))
  }

  async "test the target observer keeps observing after a target connected callback error"() {
    await this.renderFixture(`
      <div data-controller="targets" id="host">
        <div data-targets-target="item" id="a" data-throw></div>
      </div>
    `)
    this.findElement("#host").insertAdjacentHTML("beforeend", `<div data-targets-target="item" id="b"></div>`)
    await this.nextFrame

    this.assert.deepEqual(log, ["connected a", "connect host", "connected b"])
    this.assertHandled([['Error invoking "itemTargetConnected"', "connected a", "targets"]])
  }

  async "test an error in a target disconnected callback does not stop the controller from disconnecting"() {
    await this.renderFixture(`
      <div data-controller="targets" data-action="click->targets#clicked" id="host">
        <div data-targets-target="item" id="a"></div>
        <div data-targets-target="item" id="b"></div>
      </div>
    `)
    log.length = 0
    this.findElement("#host").removeAttribute("data-controller")
    await this.nextFrame
    await this.triggerEvent("#host", "click")

    this.assert.deepEqual(log, ["disconnected a", "disconnected b"])
    this.assertHandled([
      ['Error invoking "itemTargetDisconnected"', "disconnected a", "targets"],
      ['Error invoking "itemTargetDisconnected"', "disconnected b", "targets"],
    ])
  }

  async "test errors in outlet callbacks are handled"() {
    await this.renderFixture(`
      <div data-controller="outlets" data-outlets-item-outlet=".item"></div>
      <div data-controller="item" class="item" id="o"></div>
    `)
    this.findElement("#o").removeAttribute("data-controller")
    await this.nextFrame

    this.assertHandled([
      ['Error invoking "itemOutletConnected"', "outlet connected o", "outlets"],
      ['Error invoking "itemOutletDisconnected"', "outlet disconnected o", "outlets"],
    ])
  }

  async "test an error in a value changed callback does not stop the controller from connecting"() {
    await this.renderFixture(`
      <div data-controller="values" data-values-count-value="1" id="host"></div>
      <div data-controller="values" id="sibling"></div>
    `)
    this.findElement("#host").setAttribute("data-values-count-value", "2")
    await this.nextFrame

    this.assert.deepEqual(log, ["connect host", "connect sibling"])
    this.assertHandled([
      ['Error invoking "countValueChanged"', "count 1", "values"],
      ['Error invoking "countValueChanged"', "count 2", "values"],
    ])
  }

  async "test a value type error is handled with the value name in its message"() {
    await this.renderFixture(`<div data-controller="values" data-values-config-value="[1]" id="host"></div>`)

    const [{ error }] = this.handled
    this.assert.ok(error instanceof TypeError)
    this.assertHandled([
      [
        'Error invoking "configValueChanged"',
        'Stimulus Value "values.configValue" - expected value of type "object" but instead got value "[1]" of type "array"',
        "values",
      ],
    ])
  }

  async "test callback getters that throw are reported without interrupting connection"() {
    await this.renderFixture(`
      <div data-controller="getter">
        <div data-getter-target="item"></div>
      </div>
    `)

    this.assert.deepEqual(log, ["connect getter"])
    this.assertHandled([
      ['Error invoking "countValueChanged"', "reading the value callback", "getter"],
      ['Error invoking "itemTargetConnected"', "reading the target callback", "getter"],
    ])
  }

  async "test a value callback error with a read-only message is still reported"() {
    await this.assertReportsValueCallbackError(Object.freeze(new TypeError("frozen error")))
  }

  async "test a value callback error with a throwing message getter is still reported"() {
    const error = new TypeError("callback error")
    Object.defineProperty(error, "message", {
      get() {
        throw new Error("reading the error message")
      },
    })
    await this.assertReportsValueCallbackError(error)
  }

  async "test a value callback error with a throwing message setter is still reported"() {
    const error = new TypeError("callback error")
    Object.defineProperty(error, "message", {
      set() {
        throw new Error("writing the error message")
      },
    })
    await this.assertReportsValueCallbackError(error)
  }

  async "test an asynchronous value callback rejection is reported with the value name"() {
    await this.renderFixture('<div data-controller="async-callbacks" id="host"></div>')
    await this.setAttribute("#host", "data-async-callbacks-count-value", "1")

    const controller = this.asyncController
    this.assertAsyncHandled(controller, [["countValueChanged", controller.valueError]])
    this.assert.strictEqual(
      controller.valueError.message,
      'Stimulus Value "async-callbacks.countValue" - async count callback'
    )
  }

  async "test asynchronous target connected and disconnected callback rejections are reported"() {
    await this.renderFixture(`
      <div data-controller="async-callbacks" id="host">
        <div data-async-callbacks-target="item" id="target"></div>
      </div>
    `)
    const controller = this.asyncController
    this.assertAsyncHandled(controller, [["itemTargetConnected", controller.targetConnectedError]])

    await this.remove("#target")
    this.assertAsyncHandled(controller, [
      ["itemTargetConnected", controller.targetConnectedError],
      ["itemTargetDisconnected", controller.targetDisconnectedError],
    ])
  }

  async "test asynchronous outlet connected and disconnected callback rejections are reported"() {
    await this.renderFixture(`
      <div data-controller="async-callbacks" data-async-callbacks-item-outlet="#outlet" id="host"></div>
      <div data-controller="item" id="outlet"></div>
    `)
    const controller = this.asyncController
    this.assertAsyncHandled(controller, [["itemOutletConnected", controller.outletConnectedError]])

    await this.removeAttribute("#outlet", "data-controller")
    this.assertAsyncHandled(controller, [
      ["itemOutletConnected", controller.outletConnectedError],
      ["itemOutletDisconnected", controller.outletDisconnectedError],
    ])
  }

  private assertAsyncHandled(controller: AsyncCallbacksController, expected: [string, Error][]) {
    this.assert.strictEqual(this.handled.length, expected.length)
    expected.forEach(([callback, error], index) => {
      const report = this.handled[index]
      this.assert.strictEqual(report?.error, error)
      this.assert.strictEqual(report?.message, `Error invoking "${callback}"`)
      this.assert.strictEqual(report?.detail.identifier, "async-callbacks")
      this.assert.strictEqual(report?.detail.controller, controller)
      this.assert.strictEqual(report?.detail.element, controller.element)
    })
  }

  private get asyncController(): AsyncCallbacksController {
    const host = this.findElement("#host")
    return this.application.getControllerForElementAndIdentifier(host, "async-callbacks") as AsyncCallbacksController
  }

  private async assertReportsValueCallbackError(error: TypeError) {
    this.application.register(
      "probe",
      class extends Controller {
        static values = { count: Number }

        countValueChanged() {
          throw error
        }
      }
    )
    await this.renderFixture('<div data-controller="probe"></div>')

    this.assert.equal(this.handled.length, 1)
    const [handled] = this.handled
    this.assert.strictEqual(handled?.error, error)
    this.assert.strictEqual(handled?.message, 'Error invoking "countValueChanged"')
    this.assert.strictEqual(handled?.detail.identifier, "probe")
  }

  assertHandled(expected: [string, string, string][]) {
    this.assert.deepEqual(
      this.handled.map(({ message, error, detail }) => [message, error.message, detail.identifier]),
      expected
    )
  }

  get handled() {
    return (this.application as CollectingApplication).handled
  }
}
