import { Action } from "./action"
import type { Application } from "./application"
import { Binding } from "./binding"
import type { BindingObserverDelegate } from "./binding_observer"
import type { Context } from "./context"
import { EventListener, dispatchWithBindings } from "./event_listener"
import { nativeActionDescriptors } from "./action_descriptor"
import { attributeValueContainsToken } from "./selectors"
import { tokenize } from "./string_helpers"

export class Dispatcher implements BindingObserverDelegate {
  readonly application: Application
  private eventListenerMaps: Map<EventTarget, Map<string, EventListener>>
  private started: boolean

  constructor(application: Application) {
    this.application = application
    this.eventListenerMaps = new Map()
    this.started = false
  }

  start() {
    if (!this.started) {
      this.started = true
      this.eventListeners.forEach((eventListener) => eventListener.connect())
    }
  }

  stop() {
    if (this.started) {
      this.started = false
      this.eventListeners.forEach((eventListener) => eventListener.disconnect())
    }
  }

  get eventListeners(): EventListener[] {
    return Array.from(this.eventListenerMaps.values()).reduce(
      (listeners, map) => listeners.concat(Array.from(map.values())),
      [] as EventListener[]
    )
  }

  // Binding observer delegate

  bindingConnected(binding: Binding) {
    this.fetchEventListenerForBinding(binding).bindingConnected(binding)
  }

  bindingDisconnected(binding: Binding, clearEventListeners = false) {
    this.fetchEventListenerForBinding(binding).bindingDisconnected(binding)
    if (clearEventListeners) this.clearEventListenersForBinding(binding)
  }

  static dispatchWithPendingActions(dispatcher: Dispatcher, element: Element, event: Event) {
    const actionAttribute = dispatcher.application.schema.actionAttribute
    const descriptors = Element.prototype.getAttribute.call(element, actionAttribute)
    if (!dispatcher.started || !descriptors) {
      element.dispatchEvent(event)
      return
    }

    const listeners = dispatcher.eventListenerMaps.get(element)
    const observedContexts = new Set<Context>()
    for (const listener of listeners?.values() || []) {
      for (const binding of listener.bindings) observedContexts.add(binding.context)
    }

    const groups = new Map<string, Binding[]>()
    for (const [index, content] of tokenize(descriptors).entries()) {
      const action = dispatcher.parseAction(element, actionAttribute, index, content)
      if (!action || action.eventTarget !== element || action.eventName !== event.type || action.eventOptions.once) {
        continue
      }

      const context = dispatcher.ancestorContextForAction(element, action.identifier)
      if (!context || observedContexts.has(context)) continue

      const key = dispatcher.cacheKey(action.eventName, action.eventOptions)
      const binding = new PendingActionBinding(context, action)
      const group = groups.get(key)
      if (group) group.push(binding)
      else groups.set(key, [binding])
    }

    if (!groups.size) {
      element.dispatchEvent(event)
      return
    }

    // Install each new native listener at the time of dispatch. Keep its bindings specific to this
    // event so nested dispatches can use their own listener order.
    const pendingBindings = new Map<EventListener, Binding[]>()
    const releases: (() => void)[] = []
    try {
      for (const [key, bindings] of groups) {
        const existing = listeners?.get(key)
        const { eventOptions } = bindings[0]
        const listener = existing ?? new EventListener(element, event.type, eventOptions)
        pendingBindings.set(listener, bindings)
        if (!existing) {
          const handleEvent = (received: Event) => {
            if (received !== event || !dispatcher.started) return

            const registered = dispatcher.eventListenerMaps.get(element)?.get(key)
            if (registered) {
              // A native callback may have registered this group during dispatch. Use its native
              // position and binding order, even if it is too late to receive the current event.
              pendingBindings.delete(listener)
              pendingBindings.set(registered, bindings)
            } else {
              listener.handleEvent(received)
            }
          }
          releases.push(() =>
            EventTarget.prototype.removeEventListener.call(element, event.type, handleEvent, eventOptions)
          )
          EventTarget.prototype.addEventListener.call(element, event.type, handleEvent, eventOptions)
        }
      }
      dispatchWithBindings(element, event, pendingBindings)
    } finally {
      releases.forEach((release) => release())
    }
  }

  private ancestorContextForAction(element: Element, identifier: string) {
    const selector = attributeValueContainsToken(this.application.schema.controllerAttribute, CSS.escape(identifier))
    const receiver = Element.prototype.closest.call(element, selector)
    if (receiver && receiver !== element && Node.prototype.contains.call(this.application.element, receiver)) {
      return this.application.router.getContextForElementAndIdentifier(receiver, identifier)
    }
  }

  private parseAction(element: Element, attributeName: string, index: number, content: string) {
    try {
      return Action.forToken({ element, attributeName, index, content }, this.application.schema)
    } catch {
      // An invalid descriptor cannot be matched by the action observer either.
    }
  }

  // Error handling

  handleError(error: Error, message: string, detail: object = {}) {
    this.application.handleError(error, `Error ${message}`, detail)
  }

  private clearEventListenersForBinding(binding: Binding) {
    const eventListener = this.fetchEventListenerForBinding(binding)
    if (!eventListener.hasBindings()) {
      eventListener.disconnect()
      this.removeMappedEventListenerFor(binding)
    }
  }

  private removeMappedEventListenerFor(binding: Binding) {
    const { eventTarget, eventName, eventOptions } = binding
    const eventListenerMap = this.fetchEventListenerMapForEventTarget(eventTarget)
    const cacheKey = this.cacheKey(eventName, eventOptions)

    eventListenerMap.delete(cacheKey)
    if (eventListenerMap.size == 0) this.eventListenerMaps.delete(eventTarget)
  }

  private fetchEventListenerForBinding(binding: Binding): EventListener {
    const { eventTarget, eventName, eventOptions } = binding
    return this.fetchEventListener(eventTarget, eventName, eventOptions)
  }

  private fetchEventListener(
    eventTarget: EventTarget,
    eventName: string,
    eventOptions: AddEventListenerOptions
  ): EventListener {
    const eventListenerMap = this.fetchEventListenerMapForEventTarget(eventTarget)
    const cacheKey = this.cacheKey(eventName, eventOptions)
    let eventListener = eventListenerMap.get(cacheKey)
    if (!eventListener) {
      eventListener = this.createEventListener(eventTarget, eventName, eventOptions)
      eventListenerMap.set(cacheKey, eventListener)
    }
    return eventListener
  }

  private createEventListener(
    eventTarget: EventTarget,
    eventName: string,
    eventOptions: AddEventListenerOptions
  ): EventListener {
    const eventListener = new EventListener(eventTarget, eventName, eventOptions)
    if (this.started) {
      eventListener.connect()
    }
    return eventListener
  }

  private fetchEventListenerMapForEventTarget(eventTarget: EventTarget): Map<string, EventListener> {
    let eventListenerMap = this.eventListenerMaps.get(eventTarget)
    if (!eventListenerMap) {
      eventListenerMap = new Map()
      this.eventListenerMaps.set(eventTarget, eventListenerMap)
    }
    return eventListenerMap
  }

  private cacheKey(eventName: string, eventOptions: any): string {
    // Include the length so colons in the event name cannot be mistaken for option separators.
    const parts = [eventName.length, eventName]
    // A once listener is removed after its first call, so it must not be shared with other options
    const keys = eventOptions.once ? Object.keys(eventOptions).sort() : nativeActionDescriptors

    keys
      .filter((key) => key in eventOptions)
      .forEach((key) => {
        parts.push(`${eventOptions[key] ? "" : "!"}${key}`)
      })
    return parts.join(":")
  }
}

class PendingActionBinding extends Binding {
  handleEvent(event: Event) {
    const { application, element, identifier } = this.context
    if (application.router.getContextForElementAndIdentifier(element, identifier) === this.context) {
      super.handleEvent(event)
    }
  }
}
