import { lowercaseASCII } from "../mutation-observers/attribute_name"
import type { Context } from "./context"
import type { Controller } from "./controller"
import type { Module } from "./module"
import type { Scope } from "./scope"
import { attributeValueContainsToken } from "./selectors"
import { tokenize } from "./string_helpers"
import { TargetScopeRegistry, type TargetOwner, type TargetScopeObserver } from "./target_scope_registry"
import { hasElementChildren } from "./utils"

const targetScopeRegistries = new WeakMap<Module, TargetScopeRegistry>()

const observerOptions: MutationObserverInit = {
  attributes: true,
  characterData: true,
  childList: true,
  subtree: true,
}

// An empty attribute filter stops recording new changes for one target while preserving queued records.
const pausedObserverOptions: MutationObserverInit = { attributeFilter: [] }

export class ChangeObserver implements TargetScopeObserver {
  private stopped = false
  private elementObserver?: MutationObserver
  private targetTracking?: {
    attributeName: string
    selector: string
    membershipObserver: MutationObserver
    registry: TargetScopeRegistry
    owner: TargetOwner
    observersByName: Map<string, TargetChangeObserver>
  }

  static refreshTargetsForScope(module: Module, { element, identifier, schema }: Scope) {
    const registry = targetScopeRegistries.get(module)
    if (!registry) return

    const selector = attributeValueContainsToken(schema.controllerAttribute, identifier)
    registry.refreshTargetsInTree(element, selector)
  }

  constructor(private readonly context: Context) {}

  start() {
    if (hasChangeCallback(this.context.controller, "elementChanged") && !this.stopped) {
      this.elementObserver = new MutationObserver((records) =>
        this.context.invokeControllerMethod("elementChanged", records)
      )
      this.elementObserver.observe(this.context.element, observerOptions)
    }
  }

  stop() {
    this.stopped = true
    this.elementObserver?.disconnect()

    if (this.targetTracking) {
      const { membershipObserver, owner, observersByName, registry } = this.targetTracking
      membershipObserver.disconnect()
      owner.observer = undefined
      this.targetTracking = undefined
      observersByName.forEach((observer) => observer.stop())

      const { module, element } = this.context
      registry.unregisterObserver(element, this)
      if (registry.isEmpty && targetScopeRegistries.get(module) === registry) targetScopeRegistries.delete(module)
    }
  }

  observeTarget(element: Element, name: string) {
    targetScopeRegistries.get(this.context.module)?.refreshPreviousOwner(element, this)

    let observer = this.targetTracking?.observersByName.get(name)
    const methodName = `${name}TargetChanged`
    if (!observer && !hasChangeCallback(this.context.controller, methodName)) return

    const inScope = this.context.scope.containsElement(element)
    if (this.stopped || !inScope) return

    if (!observer) {
      const targetTracking = (this.targetTracking ??= this.startTrackingTargets())
      if (!targetTracking) return

      observer = new TargetChangeObserver((records) => this.context.invokeControllerMethod(methodName, records))
      targetTracking.observersByName.set(name, observer)
    }
    this.claimTarget(element)
    observer.observe(element)
  }

  pauseTargetIfMissing(element: Element, name: string) {
    this.observerForMissingTarget(element, name)?.pause(element)
  }

  unobserveTargetIfMissing(element: Element, name: string) {
    this.observerForMissingTarget(element, name)?.unobserve(element)
  }

  refreshTarget(element: Element) {
    const observersByName = this.targetTracking?.observersByName
    if (!observersByName) return

    let targetNames: string[] | undefined
    let claimedTarget = false
    for (const [name, observer] of observersByName) {
      if (!observer.tracks(element)) continue

      targetNames ??= this.targetNamesInScope(element)
      if (!targetNames) return

      if (targetNames.includes(name)) {
        if (!claimedTarget) {
          this.claimTarget(element)
          claimedTarget = true
        }
        observer.resume(element)
      } else {
        observer.pause(element)
      }
    }
  }

  pauseTarget(element: Element) {
    this.targetTracking?.observersByName.forEach((observer) => observer.pause(element))
  }

  mayStillTrackTarget(element: Element, observerLimit: number) {
    const observersByName = this.targetTracking?.observersByName
    if (!observersByName) return false
    if (observersByName.size > observerLimit) return true

    for (const observer of observersByName.values()) {
      if (observer.tracks(element)) return true
    }
    return false
  }

  private startTrackingTargets() {
    const { module, element, identifier, schema } = this.context
    const attributeName = schema.targetAttributeForScope(identifier)
    if (this.stopped) return

    const lowercaseName = lowercaseASCII(attributeName)
    const attributeFilter = attributeName == lowercaseName ? [attributeName] : [attributeName, lowercaseName]

    // Keep tracking targets while TargetObserver is paused during callbacks.
    const membershipObserver = new MutationObserver((records) => this.refreshTargetsForMutations(records))
    membershipObserver.observe(element, { attributeFilter, childList: true, subtree: true })

    let registry = targetScopeRegistries.get(module)
    if (!registry) {
      registry = new TargetScopeRegistry()
      targetScopeRegistries.set(module, registry)
    }
    const owner = registry.registerObserver(element, this)
    return {
      attributeName,
      selector: `[${attributeName}]`,
      membershipObserver,
      registry,
      owner,
      observersByName: new Map<string, TargetChangeObserver>(),
    }
  }

  private refreshTargetsForMutations(records: MutationRecord[]) {
    let lastAttributeTarget: Element | undefined
    let lastTreeRoot: Node | undefined

    // Removal and insertion of the same subtree are checked against the final DOM.
    const refreshTree = (node: Node) => {
      if (node === lastTreeRoot) return
      lastTreeRoot = node
      this.refreshTargetsInTree(node)
    }

    for (const record of records) {
      if (record.type == "attributes") {
        const element = record.target as Element
        if (element === lastAttributeTarget) continue
        lastAttributeTarget = element
        this.refreshTarget(element)
      } else {
        lastAttributeTarget = undefined
        record.removedNodes.forEach(refreshTree)
        record.addedNodes.forEach(refreshTree)
      }
    }
  }

  private refreshTargetsInTree(node: Node) {
    if (!isElementNode(node) || !this.targetTracking) return

    const { selector, registry } = this.targetTracking
    if (registry.hasKnownTarget(node)) this.refreshTarget(node)
    if (hasElementChildren(node)) {
      Element.prototype.querySelectorAll.call(node, selector).forEach((target) => {
        if (registry.hasKnownTarget(target)) this.refreshTarget(target)
      })
    }
  }

  private observerForMissingTarget(element: Element, name: string) {
    const observer = this.targetTracking?.observersByName.get(name)
    if (observer?.tracks(element)) {
      const targetNames = this.targetNamesInScope(element)
      if (targetNames && !targetNames.includes(name)) return observer
    }
  }

  private targetNamesInScope(element: Element) {
    const { targetTracking } = this
    if (!targetTracking) return

    const inScope = this.context.scope.containsElement(element)
    // A custom schema getter can unload the controller during the scope check.
    if (this.targetTracking !== targetTracking) return

    const value = inScope ? Element.prototype.getAttribute.call(element, targetTracking.attributeName) : null
    return value ? tokenize(value) : []
  }

  private claimTarget(element: Element) {
    const { targetTracking } = this
    targetTracking?.registry.claimTarget(element, targetTracking.owner)
  }
}

class TargetChangeObserver {
  // Keep paused elements eligible to resume until their disconnection is processed.
  private readonly targets = new WeakMap<Element, "observing" | "paused">()
  private readonly observer: MutationObserver

  constructor(callback: MutationCallback) {
    this.observer = new MutationObserver(callback)
  }

  tracks(element: Element) {
    return this.targets.has(element)
  }

  observe(element: Element) {
    if (this.targets.get(element) == "observing") return

    this.observer.observe(element, observerOptions)
    this.targets.set(element, "observing")
  }

  pause(element: Element) {
    if (this.targets.get(element) == "observing") {
      this.observer.observe(element, pausedObserverOptions)
      this.targets.set(element, "paused")
    }
  }

  resume(element: Element) {
    if (this.targets.get(element) == "paused") this.observe(element)
  }

  unobserve(element: Element) {
    this.pause(element)
    this.targets.delete(element)
  }

  stop() {
    this.observer.disconnect()
  }
}

function hasChangeCallback(controller: Controller, name: string) {
  try {
    if (!(name in controller)) return false

    const visited = new Set<object>()
    for (let object = controller; object; object = Object.getPrototypeOf(object)) {
      if (visited.has(object)) return false
      visited.add(object)
      const descriptor = Object.getOwnPropertyDescriptor(object, name)
      if (descriptor) return typeof descriptor.value == "function"
    }
  } catch {
    // Some controllers restrict property inspection through a Proxy.
  }
  return false
}

function isElementNode(node: Node): node is Element {
  return Reflect.get(Node.prototype, "nodeType", node) == Node.ELEMENT_NODE
}
