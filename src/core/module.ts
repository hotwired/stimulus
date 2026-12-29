import type { Application } from "./application"
import { ChangeObserver } from "./change_observer"
import { Context, connectContextFromObservation } from "./context"
import type { ControllerConstructor } from "./controller"
import type { Definition } from "./definition"
import { blessDefinition } from "./definition"
import type { Scope } from "./scope"

export class Module {
  readonly application: Application
  readonly definition: Definition
  private contextsByScope: WeakMap<Scope, Context>
  private connectedContextsByElement: Map<Element, Context>

  constructor(application: Application, definition: Definition) {
    this.application = application
    this.definition = blessDefinition(definition)
    this.contextsByScope = new WeakMap()
    this.connectedContextsByElement = new Map()
  }

  get identifier(): string {
    return this.definition.identifier
  }

  get controllerConstructor(): ControllerConstructor {
    return this.definition.controllerConstructor
  }

  get contexts(): Context[] {
    return Array.from(this.connectedContextsByElement.values())
  }

  connectContextForScope(scope: Scope, observed = false) {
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

  private fetchContextForScope(scope: Scope): Context {
    let context = this.contextsByScope.get(scope)
    if (!context) {
      context = new Context(this, scope)
      this.contextsByScope.set(scope, context)
    }
    return context
  }
}
