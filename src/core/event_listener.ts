import type { Binding } from "./binding"

let pendingDispatch: { event: Event; bindings: Map<EventListener, Binding[]> } | undefined

export function dispatchWithBindings(element: Element, event: Event, bindings: Map<EventListener, Binding[]>) {
  const previous = pendingDispatch
  pendingDispatch = { event, bindings }
  try {
    element.dispatchEvent(event)
  } finally {
    pendingDispatch = previous
  }
}

export class EventListener implements EventListenerObject {
  readonly eventTarget: EventTarget
  readonly eventName: string
  readonly eventOptions: AddEventListenerOptions
  private unorderedBindings: Set<Binding>

  constructor(eventTarget: EventTarget, eventName: string, eventOptions: AddEventListenerOptions) {
    this.eventTarget = eventTarget
    this.eventName = eventName
    this.eventOptions = eventOptions
    this.unorderedBindings = new Set()
  }

  connect() {
    this.eventTarget.addEventListener(this.eventName, this, this.eventOptions)
  }

  disconnect() {
    this.eventTarget.removeEventListener(this.eventName, this, this.eventOptions)
  }

  // Binding observer delegate

  bindingConnected(binding: Binding) {
    this.unorderedBindings.add(binding)
  }

  bindingDisconnected(binding: Binding) {
    this.unorderedBindings.delete(binding)
  }

  handleEvent(event: Event) {
    const pendingBindings = pendingDispatch?.event === event ? pendingDispatch.bindings.get(this) : undefined

    // FIXME: Determine why TS won't recognize that the extended event has immediatePropagationStopped
    const extendedEvent = extendEvent(event) as any
    const bindings = pendingBindings ? sortBindings([...this.unorderedBindings, ...pendingBindings]) : this.bindings
    for (const binding of bindings) {
      if (extendedEvent.immediatePropagationStopped) {
        break
      } else {
        binding.handleEvent(extendedEvent)
      }
    }
  }

  hasBindings() {
    return this.unorderedBindings.size > 0
  }

  get bindings(): Binding[] {
    return sortBindings(Array.from(this.unorderedBindings))
  }
}

function sortBindings(bindings: Binding[]) {
  return bindings.sort((left, right) => left.index - right.index)
}

function extendEvent(event: Event) {
  if ("immediatePropagationStopped" in event) {
    return event
  } else {
    const { stopImmediatePropagation } = event
    return Object.assign(event, {
      immediatePropagationStopped: false,
      stopImmediatePropagation() {
        this.immediatePropagationStopped = true
        stopImmediatePropagation.call(this)
      },
    })
  }
}
