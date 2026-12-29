import type { ErrorHandler } from "./error_handler"
import type { Schema } from "./schema"
import type { Scope } from "./scope"
import { tokenize } from "./string_helpers"
import type { Token, ValueListObserverDelegate } from "../mutation-observers"
import { ValueListObserver } from "../mutation-observers"

export interface ScopeObserverDelegate extends ErrorHandler {
  createScopeForElementAndIdentifier(element: Element, identifier: string): Scope
  scopeConnected(scope: Scope, observed?: boolean): void
  scopeDisconnected(scope: Scope): void
}

export class ScopeObserver implements ValueListObserverDelegate<Scope> {
  readonly element: Element
  readonly schema: Schema
  // A controller only cares whether its identifier is listed, not where, or how many times.
  readonly tokenOrderMatters = false
  private delegate: ScopeObserverDelegate
  private valueListObserver: ValueListObserver<Scope>
  private scopesByIdentifierByElement: WeakMap<Element, Map<string, Scope>>
  private scopeReferenceCounts: WeakMap<Scope, number>
  private readonly scopesPendingObservation = new Set<Scope>()
  private starting = false

  constructor(element: Element, schema: Schema, delegate: ScopeObserverDelegate) {
    this.element = element
    this.schema = schema
    this.delegate = delegate
    this.valueListObserver = new ValueListObserver(this.element, this.controllerAttribute, this)
    this.scopesByIdentifierByElement = new WeakMap()
    this.scopeReferenceCounts = new WeakMap()
  }

  start() {
    this.starting = true
    try {
      this.valueListObserver.start()
    } finally {
      this.starting = false
    }
  }

  stop() {
    this.valueListObserver.stop()
  }

  get controllerAttribute() {
    return this.schema.controllerAttribute
  }

  // Value observer delegate

  parseValueForToken(token: Token): Scope | undefined {
    const { element, content: identifier } = token
    return this.parseValueForElementAndIdentifier(element, identifier)
  }

  parseValueForElementAndIdentifier(element: Element, identifier: string): Scope | undefined {
    const scopesByIdentifier = this.fetchScopesByIdentifierForElement(element)

    let scope = scopesByIdentifier.get(identifier)
    if (!scope) {
      scope = this.delegate.createScopeForElementAndIdentifier(element, identifier)
      scopesByIdentifier.set(identifier, scope)
    }

    return scope
  }

  connectScopeBeforeObservation(scope: Scope) {
    if (Node.prototype.contains.call(this.element, scope.element)) {
      if (!this.scopesPendingObservation.size) queueMicrotask(() => this.reconcileScopesPendingObservation())
      this.scopesPendingObservation.add(scope)
    }

    this.delegate.scopeConnected(scope)
  }

  elementMatchedValue(element: Element, value: Scope) {
    this.scopesPendingObservation.delete(value)
    const referenceCount = (this.scopeReferenceCounts.get(value) || 0) + 1
    this.scopeReferenceCounts.set(value, referenceCount)
    if (referenceCount == 1) {
      this.delegate.scopeConnected(value, !this.starting)
    }
  }

  elementUnmatchedValue(element: Element, value: Scope) {
    const referenceCount = this.scopeReferenceCounts.get(value)
    if (referenceCount) {
      this.scopeReferenceCounts.set(value, referenceCount - 1)
      if (referenceCount == 1) {
        this.delegate.scopeDisconnected(value)
      }
    }
  }

  private reconcileScopesPendingObservation() {
    const scopes = Array.from(this.scopesPendingObservation)
    this.scopesPendingObservation.clear()

    // Lifecycle callbacks can remove a scope before any controller token is observed to track its disconnection.
    for (const scope of scopes) {
      const identifiers = tokenize(scope.element.getAttribute(this.controllerAttribute) || "")
      if (!Node.prototype.contains.call(this.element, scope.element) || !identifiers.includes(scope.identifier)) {
        this.delegate.scopeDisconnected(scope)
      }
    }
  }

  private fetchScopesByIdentifierForElement(element: Element) {
    let scopesByIdentifier = this.scopesByIdentifierByElement.get(element)
    if (!scopesByIdentifier) {
      scopesByIdentifier = new Map()
      this.scopesByIdentifierByElement.set(element, scopesByIdentifier)
    }
    return scopesByIdentifier
  }
}
