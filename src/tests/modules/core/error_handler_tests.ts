import type { ControllerConstructor } from "../../../core/controller"
import { Controller } from "../../../core/controller"
import { Application } from "../../../core/application"
import { ControllerTestCase } from "../../cases/controller_test_case"

class MockLogger {
  errors: any[] = []
  logs: any[] = []
  warns: any[] = []

  log(event: any) {
    this.logs.push(event)
  }

  error(event: any) {
    this.errors.push(event)
  }

  warn(event: any) {
    this.warns.push(event)
  }

  groupCollapsed() {}
  groupEnd() {}
}

class ErrorWhileConnectingController extends Controller {
  connect() {
    throw new Error("bad!")
  }
}

class TestApplicationWithDefaultErrorBehavior extends Application {}

interface LifecycleError {
  error: Error
  message: string
  detail: { identifier?: string; controller?: Controller; element?: Element }
}

function pendingLifecycleError() {
  let reject!: (error: Error) => void
  const promise = new Promise<void>((_resolve, onReject) => {
    reject = onReject
  })

  // Keep the rejection handled even when Stimulus fails to report it.
  void promise.catch(() => {})
  return { promise, reject }
}

export default class ErrorHandlerTests extends ControllerTestCase(ErrorWhileConnectingController) {
  controllerConstructor = ErrorWhileConnectingController
  private readonly previousWindowErrorHandler = window.onerror

  async setupApplication() {
    const logger = new MockLogger()

    this.application = new TestApplicationWithDefaultErrorBehavior(this.fixtureElement, this.schema)
    this.application.logger = logger

    window.onerror = function (message, source, lineno, colno, _error) {
      logger.log(
        `error from window.onerror. message = ${message}, source = ${source}, lineno = ${lineno}, colno = ${colno}`
      )
    }

    super.setupApplication()
  }

  async teardown() {
    window.onerror = this.previousWindowErrorHandler
  }

  async "test errors in connect are thrown and handled by built in logger"() {
    const mockLogger: any = this.application.logger

    // when `ErrorWhileConnectingController#connect` throws, the controller's application's logger's `error` function
    // is called; in this case that's `MockLogger#error`.
    this.assert.equal(1, mockLogger.errors.length)
  }

  async "test errors in connect are thrown and handled by window.onerror"() {
    const mockLogger: any = this.application.logger

    this.assert.equal(1, mockLogger.logs.length)
    this.assert.equal(
      "error from window.onerror. message = Error connecting controller, source = , lineno = 0, colno = 0",
      mockLogger.logs[0]
    )
  }

  async "test initialize rejections are reported after connect"() {
    const { promise, reject } = pendingLifecycleError()
    let connected = false
    const { errors, element, controller } = await this.mountLifecycleController(
      class extends Controller {
        initialize() {
          return promise
        }

        connect() {
          connected = true
        }
      }
    )

    this.assert.ok(connected)
    const error = new Error("initialize failed")
    reject(error)
    await this.nextFrame

    this.assertLifecycleError(errors, error, "Error initializing controller", controller, element)
  }

  async "test connect rejections are reported once after disconnect"() {
    const { promise, reject } = pendingLifecycleError()
    const calls: string[] = []
    const { errors, element, controller } = await this.mountLifecycleController(
      class extends Controller {
        connect() {
          calls.push("connect")
          return promise
        }

        disconnect() {
          calls.push("disconnect")
        }
      }
    )

    this.assert.deepEqual(calls, ["connect"])
    await this.remove(element)
    this.assert.deepEqual(calls, ["connect", "disconnect"])
    this.assert.strictEqual(this.application.getControllerForElementAndIdentifier(element, "async-lifecycle"), null)
    this.assert.deepEqual(errors, [])

    const error = new Error("connect failed")
    reject(error)
    await this.nextFrame

    this.assertLifecycleError(errors, error, "Error connecting controller", controller, element)
  }

  async "test disconnect rejections are reported after the controller is removed"() {
    const { promise, reject } = pendingLifecycleError()
    const { errors, element, controller } = await this.mountLifecycleController(
      class extends Controller {
        disconnect() {
          return promise
        }
      }
    )

    await this.remove(element)
    this.assert.strictEqual(this.application.getControllerForElementAndIdentifier(element, "async-lifecycle"), null)
    const error = new Error("disconnect failed")
    reject(error)
    await this.nextFrame

    this.assertLifecycleError(errors, error, "Error disconnecting controller", controller, element)
  }

  private async mountLifecycleController(controllerConstructor: ControllerConstructor) {
    const errors: LifecycleError[] = []
    this.application.handleError = (error, message, detail) => {
      errors.push({ error, message, detail })
    }

    const element = document.createElement("div")
    element.setAttribute("data-controller", "async-lifecycle")
    this.application.register("async-lifecycle", controllerConstructor)
    await this.appendChild(this.fixtureElement, element)

    const controller = this.application.getControllerForElementAndIdentifier(element, "async-lifecycle")
    this.assert.ok(controller)
    return { errors, element, controller }
  }

  private assertLifecycleError(
    errors: LifecycleError[],
    error: Error,
    message: string,
    controller: Controller | null,
    element: Element
  ) {
    this.assert.strictEqual(errors.length, 1)
    const [report] = errors
    this.assert.strictEqual(report?.error, error)
    this.assert.strictEqual(report?.message, message)
    this.assert.strictEqual(report?.detail.identifier, "async-lifecycle")
    this.assert.strictEqual(report?.detail.controller, controller)
    this.assert.strictEqual(report?.detail.element, element)
  }
}
