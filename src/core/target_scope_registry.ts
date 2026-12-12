import { hasElementChildren } from "./utils"

export interface TargetScopeObserver {
  refreshTarget(element: Element): void
  pauseTarget(element: Element): void
  mayStillTrackTarget(element: Element, observerLimit: number): boolean
}

export interface TargetOwner {
  observer?: TargetScopeObserver
}

type TargetVisitor = (target: Element, owner: TargetOwner) => void
const targetIndexLimit = 8

export class TargetScopeRegistry {
  private readonly observersByScopeElement = new Map<Element, TargetScopeObserver>()
  private readonly ownersByTarget = new WeakMap<Element, TargetOwner>()
  private targetIndex =
    typeof WeakRef == "function" ? new TargetReferenceIndex((target) => this.forgetUntrackedTarget(target)) : undefined

  get isEmpty() {
    return this.observersByScopeElement.size === 0
  }

  registerObserver(element: Element, observer: TargetScopeObserver): TargetOwner {
    this.observersByScopeElement.set(element, observer)
    return { observer }
  }

  unregisterObserver(element: Element, observer: TargetScopeObserver) {
    if (this.observersByScopeElement.get(element) === observer) {
      this.observersByScopeElement.delete(element)
    }
  }

  refreshTargetsInTree(element: Element, scopeSelector: string) {
    // Targets may have moved from a different branch or lost their target attribute.
    this.forEachKnownTargetInTree(element, (target, owner) => {
      const scopeElement = Element.prototype.closest.call(target, scopeSelector)
      const nextObserver = scopeElement ? this.observersByScopeElement.get(scopeElement) : undefined
      const previousObserver = owner.observer
      if (previousObserver !== nextObserver) previousObserver?.pauseTarget(target)
      nextObserver?.refreshTarget(target)
    })
  }

  refreshPreviousOwner(element: Element, observer: TargetScopeObserver) {
    const previousObserver = this.ownersByTarget.get(element)?.observer
    if (previousObserver && previousObserver !== observer) previousObserver.refreshTarget(element)
  }

  hasKnownTarget(element: Element) {
    return this.ownersByTarget.has(element)
  }

  claimTarget(element: Element, owner: TargetOwner) {
    const previousOwner = this.ownersByTarget.get(element)
    if (previousOwner === owner) return

    if (!previousOwner) this.indexTarget(element)
    this.ownersByTarget.set(element, owner)
    previousOwner?.observer?.pauseTarget(element)
  }

  private forEachKnownTargetInTree(element: Element, visit: TargetVisitor) {
    this.visitKnownTarget(element, visit)
    if (!hasElementChildren(element)) return

    if (this.targetIndex) {
      this.targetIndex.forEachDescendantCandidate(element, (target) => this.visitKnownTarget(target, visit))
    } else {
      this.forEachKnownDescendant(element, visit)
    }
  }

  private indexTarget(element: Element) {
    if (this.targetIndex && !this.targetIndex.tryAdd(element)) this.targetIndex = undefined
  }

  private visitKnownTarget(element: Element, visit: TargetVisitor) {
    const owner = this.ownersByTarget.get(element)
    if (owner) visit(element, owner)
  }

  private forEachKnownDescendant(element: Element, visit: TargetVisitor) {
    const descendants = Element.prototype.querySelectorAll.call(element, "*")
    for (let index = 0, length = descendants.length; index < length; index++) {
      this.visitKnownTarget(descendants[index], visit)
    }
  }

  private forgetUntrackedTarget(target: Element) {
    if (this.observersByScopeElement.size > targetIndexLimit) return false

    // An earlier scope can still track a paused target.
    for (const observer of this.observersByScopeElement.values()) {
      if (observer.mayStillTrackTarget(target, targetIndexLimit)) return false
    }
    this.ownersByTarget.delete(target)
    return true
  }
}

interface TargetReference {
  deref(): Element | undefined
}

declare const WeakRef: new (target: Element) => TargetReference

class TargetReferenceIndex {
  private readonly references: TargetReference[] = []
  // Only try to free a slot after the index has avoided a large scan.
  private reuseOnNextAddition = false

  constructor(private readonly forgetUntrackedTarget: (target: Element) => boolean) {}

  tryAdd(element: Element) {
    const index = this.isFull ? this.findReusableSlot() : this.references.length
    if (index < 0) return false

    this.references[index] = new WeakRef(element)
    return true
  }

  forEachDescendantCandidate(element: Element, visit: (target: Element) => void) {
    const smallTree = this.isFull ? this.snapshotSmallTree(element) : undefined
    if (smallTree) {
      smallTree.forEach(visit)
    } else {
      for (const reference of this.references) {
        const target = reference.deref()
        if (target && isDescendantOf(target, element)) visit(target)
      }
    }
  }

  private findReusableSlot() {
    const index = this.reuseOnNextAddition
      ? this.references.findIndex((reference) => {
          const target = reference.deref()
          return !target || this.forgetUntrackedTarget(target)
        })
      : -1
    this.reuseOnNextAddition = false
    return index
  }

  private snapshotSmallTree(element: Element) {
    const descendants: HTMLCollectionOf<Element> = Element.prototype.getElementsByTagName.call(element, "*")
    const firstDescendantBeyondLimit = HTMLCollection.prototype.item.call(descendants, targetIndexLimit)
    if (firstDescendantBeyondLimit) {
      this.reuseOnNextAddition = true
      return
    }

    // A schema getter can move elements while targets are refreshed.
    return Array.from(descendants)
  }

  private get isFull() {
    return this.references.length === targetIndexLimit
  }
}

function isDescendantOf(element: Element, root: Element) {
  return element !== root && Node.prototype.contains.call(root, element)
}
