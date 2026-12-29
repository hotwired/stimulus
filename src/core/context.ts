import type { Application } from "./application"
import { BindingObserver } from "./binding_observer"
import { ChangeObserver } from "./change_observer"
import type { Controller } from "./controller"
import type { Dispatcher } from "./dispatcher"
import type { ErrorHandler } from "./error_handler"
import { promiseForResult } from "./error_handler"
import type { Module } from "./module"
import type { Schema } from "./schema"
import type { Scope } from "./scope"
import { ValueObserver } from "./value_observer"
import type { TargetObserverDelegate } from "./target_observer"
import { TargetObserver } from "./target_observer"
import type { OutletObserverDelegate } from "./outlet_observer"
import { OutletObserver } from "./outlet_observer"
import { namespaceCamelize } from "./string_helpers"

const observedConnections = new WeakSet<Context>()
const connectingFromObservation = new WeakSet<Context>()

export function connectContextFromObservation(context: Context) {
  observedConnections.add(context)
  try {
    context.connect()
  } finally {
    observedConnections.delete(context)
  }
}

export function isConnectingFromObservation(context: Context) {
  return connectingFromObservation.has(context)
}

export class Context implements ErrorHandler, TargetObserverDelegate, OutletObserverDelegate {
  readonly module: Module
  readonly scope: Scope
  readonly controller: Controller
  private bindingObserver: BindingObserver
  private valueObserver: ValueObserver
  private targetObserver: TargetObserver
  private outletObserver: OutletObserver
  private changeObserver?: ChangeObserver

  constructor(module: Module, scope: Scope) {
    this.module = module
    this.scope = scope
    this.controller = new module.controllerConstructor(this)
    this.bindingObserver = new BindingObserver(this, this.dispatcher)
    this.valueObserver = new ValueObserver(this, this.controller)
    this.targetObserver = new TargetObserver(this, this)
    this.outletObserver = new OutletObserver(this, this)

    try {
      const result = this.controller.initialize()
      promiseForResult(result)?.catch((error) => this.handleError(error, "initializing controller"))
      this.logDebugActivity("initialize")
    } catch (error: any) {
      this.handleError(error, "initializing controller")
    }
  }

  connect() {
    const observed = observedConnections.delete(this)
    this.bindingObserver.start()
    if (!this.changeObserver) {
      const changeObserver = new ChangeObserver(this)
      this.changeObserver = changeObserver
      changeObserver.start()
      if (this.changeObserver !== changeObserver) return
    }
    this.valueObserver.start()
    this.targetObserver.start()
    this.outletObserver.start()

    try {
      const result = this.invokeConnect(observed)
      promiseForResult(result)?.catch((error) => this.handleError(error, "connecting controller"))
      this.logDebugActivity("connect")
    } catch (error: any) {
      this.handleError(error, "connecting controller")
    }
  }

  private invokeConnect(observed: boolean) {
    const previous = connectingFromObservation.delete(this)
    if (observed) connectingFromObservation.add(this)
    try {
      return this.controller.connect()
    } finally {
      if (observed) connectingFromObservation.delete(this)
      if (previous) connectingFromObservation.add(this)
    }
  }

  refresh() {
    this.outletObserver.refresh()
  }

  disconnect() {
    this.changeObserver?.stop()
    this.changeObserver = undefined

    try {
      const result = this.controller.disconnect()
      promiseForResult(result)?.catch((error) => this.handleError(error, "disconnecting controller"))
      this.logDebugActivity("disconnect")
    } catch (error: any) {
      this.handleError(error, "disconnecting controller")
    }

    this.outletObserver.stop()
    this.targetObserver.stop()
    this.valueObserver.stop()
    this.bindingObserver.stop()
  }

  get application(): Application {
    return this.module.application
  }

  get identifier(): string {
    return this.module.identifier
  }

  get schema(): Schema {
    return this.application.schema
  }

  get dispatcher(): Dispatcher {
    return this.application.dispatcher
  }

  get element(): Element {
    return this.scope.element
  }

  get parentElement(): Element | null {
    return this.element.parentElement
  }

  // Error handling

  handleError(error: Error, message: string, detail: object = {}) {
    const { identifier, controller, element } = this
    detail = Object.assign({ identifier, controller, element }, detail)
    this.application.handleError(error, `Error ${message}`, detail)
  }

  // Debug logging

  logDebugActivity = (functionName: string, detail: object = {}): void => {
    const { identifier, controller, element } = this
    detail = Object.assign({ identifier, controller, element }, detail)
    this.application.logDebugActivity(this.identifier, functionName, detail)
  }

  // Target observer delegate

  targetConnected(element: Element, name: string) {
    const { changeObserver } = this
    changeObserver?.observeTarget(element, name)
    if (this.changeObserver === changeObserver) {
      this.invokeControllerMethod(`${name}TargetConnected`, element)
      changeObserver?.pauseTargetIfMissing(element, name)
    }
  }

  targetDisconnected(element: Element, name: string) {
    this.changeObserver?.unobserveTargetIfMissing(element, name)
    this.invokeControllerMethod(`${name}TargetDisconnected`, element)
  }

  // Outlet observer delegate

  outletConnected(outlet: Controller, element: Element, name: string) {
    this.invokeControllerMethod(`${namespaceCamelize(name)}OutletConnected`, outlet, element)
  }

  outletDisconnected(outlet: Controller, element: Element, name: string) {
    this.invokeControllerMethod(`${namespaceCamelize(name)}OutletDisconnected`, outlet, element)
  }

  // Private

  invokeControllerMethod(methodName: string, ...args: any[]) {
    const controller: any = this.controller

    try {
      const method = controller[methodName]
      if (typeof method == "function") {
        const result = Reflect.apply(method, controller, args)
        promiseForResult(result)?.catch((error) => this.handleError(error, `invoking "${methodName}"`))
      }
    } catch (error: any) {
      this.handleError(error, `invoking "${methodName}"`)
    }
  }
}
