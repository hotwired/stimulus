import { Context } from "./context"

export interface ChangeObserverDelegate {
  elementChanged(mutations: MutationRecord[]): void
  targetChanged(name: string, mutations: MutationRecord[]): void
}

const observerOptions: MutationObserverInit = {
  attributes: true,
  characterData: true,
  childList: true,
  subtree: true,
}

export class ChangeObserver {
  readonly context: Context
  readonly delegate: ChangeObserverDelegate
  private readonly targetsByName = new Map<string, Set<Element>>()
  private mutationObserver?: MutationObserver

  constructor(context: Context, delegate: ChangeObserverDelegate) {
    this.context = context
    this.delegate = delegate
  }

  start() {
    if (!this.mutationObserver) {
      this.mutationObserver = new MutationObserver((mutations) => this.processEntries(mutations))
      this.refresh()
    }
  }

  stop() {
    if (this.mutationObserver) {
      this.mutationObserver.disconnect()
      delete this.mutationObserver
      this.targetsByName.clear()
    }
  }

  observeTarget(element: Element, name: string) {
    if (!this.mutationObserver || !this.observesTarget(name)) return

    let targets = this.targetsByName.get(name)
    if (!targets) this.targetsByName.set(name, (targets = new Set()))

    targets.add(element)
    this.refresh()
  }

  unobserveTarget(element: Element, name: string) {
    const targets = this.targetsByName.get(name)

    if (this.mutationObserver && targets?.delete(element)) {
      if (!targets.size) this.targetsByName.delete(name)
      this.refresh()
    }
  }

  // Private

  private refresh() {
    const { mutationObserver } = this
    if (!mutationObserver) return

    // `MutationObserver` can't stop observing a single node, so flush what has already been
    // recorded, then re-observe every node that's still relevant.
    this.processEntries(mutationObserver.takeRecords())
    mutationObserver.disconnect()

    if (this.observesElement) mutationObserver.observe(this.element, observerOptions)

    for (const targets of Array.from(this.targetsByName.values())) {
      for (const target of Array.from(targets)) mutationObserver.observe(target, observerOptions)
    }
  }

  private processEntries(mutations: MutationRecord[]) {
    if (!mutations.length) return

    const elementEntries = this.observesElement ? mutations.filter(({ target }) => this.element.contains(target)) : []
    if (elementEntries.length) this.delegate.elementChanged(elementEntries)

    for (const [name, targets] of Array.from(this.targetsByName)) {
      const targetEntries = mutations.filter((mutation) =>
        Array.from(targets).some((target) => target.contains(mutation.target))
      )
      if (targetEntries.length) this.delegate.targetChanged(name, targetEntries)
    }
  }

  private get observesElement() {
    return this.respondsTo("elementChanged")
  }

  private observesTarget(name: string) {
    return this.respondsTo(`${name}TargetChanged`)
  }

  private respondsTo(methodName: string) {
    return typeof (this.context.controller as any)[methodName] == "function"
  }

  private get element() {
    return this.context.element
  }
}
