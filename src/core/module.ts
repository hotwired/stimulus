import { Application } from "./application"
import { bless } from "./blessing"
import { ChangeObserver } from "./change_observer"
import { Context, connectContextFromObservation } from "./context"
import { ControllerConstructor } from "./controller"
import { Definition } from "./definition"
import { Scope } from "./scope"

export class Module {
  readonly application: Application
  readonly definition: Definition
  private contextsByScope: WeakMap<Scope, Context>
  private connectedContextsByElement: Map<Element, Context>
  private blessedControllerConstructor?: ControllerConstructor
  private blessingFailed = false

  constructor(application: Application, definition: Definition) {
    this.application = application
    this.definition = definition
    this.contextsByScope = new WeakMap()
    this.connectedContextsByElement = new Map()
  }

  get identifier(): string {
    return this.definition.identifier
  }

  get controllerConstructor(): ControllerConstructor {
    return (this.blessedControllerConstructor ??= bless(this.definition.controllerConstructor))
  }

  get contexts(): Context[] {
    return Array.from(this.connectedContextsByElement.values())
  }

  connectContextForScope(scope: Scope, observed = false) {
    if (!this.canConstructController(scope)) return

    // An outlet can connect the scope before targets are moved into it.
    ChangeObserver.refreshTargetsForScope(this, scope)
    const context = this.fetchContextForScope(scope)

    if (this.connectedContextsByElement.get(scope.element) !== context) {
      this.connectedContextsByElement.set(scope.element, context)
      if (observed) connectContextFromObservation(context)
      else context.connect()
    }
  }

  disconnectContextForScope(scope: Scope) {
    const context = this.contextsByScope.get(scope)
    if (context) {
      ChangeObserver.refreshTargetsForScope(this, scope)
      this.connectedContextsByElement.delete(scope.element)
      context.disconnect()
    }
  }

  getConnectedContextForElement(element: Element): Context | undefined {
    return this.connectedContextsByElement.get(element)
  }

  // Blessing evaluates the controller's static properties, so an invalid definition throws here.
  // Report it once rather than interrupting the observer, which may have other controllers to connect.
  private canConstructController({ element }: Scope): boolean {
    if (this.blessingFailed) return false

    try {
      return !!this.controllerConstructor
    } catch (error: any) {
      this.blessingFailed = true
      const { identifier } = this
      this.application.handleError(error, "Error defining controller", { identifier, element })
      return false
    }
  }

  private fetchContextForScope(scope: Scope): Context {
    let context = this.contextsByScope.get(scope)
    if (!context) {
      context = new Context(this, scope)
      this.contextsByScope.set(scope, context)
    }
    return context
  }
}
