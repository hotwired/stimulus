import { Multimap } from "../multimap"
import { ElementObserver, ElementObserverDelegate } from "../mutation-observers/element_observer"
import { Token, TokenListObserver, TokenListObserverDelegate } from "../mutation-observers/token_list_observer"
import { tokenize } from "./string_helpers"
import {
  AriaAttributeName,
  AriaPropertyName,
  ariaMapping,
  isAriaAttributeName,
  forEachAriaMapping,
  getAriaElements,
} from "./aria"

export interface AriaElementObserverDelegate {
  ariaElementConnected(element: Element, attributeName: AriaAttributeName, propertyName: AriaPropertyName): void
  ariaElementDisconnected(element: Element, attributeName: AriaAttributeName, propertyName: AriaPropertyName): void
}

export class AriaElementObserver implements ElementObserverDelegate, TokenListObserverDelegate {
  readonly delegate: AriaElementObserverDelegate
  readonly element: Element
  readonly root: Document
  readonly elementObserver: ElementObserver
  readonly tokenListObservers: TokenListObserver[] = []
  readonly elementsByAttributeName = new Multimap<AriaAttributeName, Element>()

  constructor(element: Element, root: Document, delegate: AriaElementObserverDelegate) {
    this.delegate = delegate
    this.element = element
    this.root = root

    this.elementObserver = new ElementObserver(root.body, this)
    forEachAriaMapping((attributeName) => {
      this.tokenListObservers.push(new TokenListObserver(element, attributeName, this))
    })
  }

  start() {
    if (this.elementObserver.started) return

    this.elementObserver.start()
    for (const observer of this.tokenListObservers) observer.start()
  }

  stop() {
    if (this.elementObserver.started) {
      this.disconnectAllElements()
      for (const observer of this.tokenListObservers) observer.stop()
      this.elementObserver.stop()
    }
  }

  // Element observer delegate

  matchElement(element: Element) {
    return Element.prototype.hasAttribute.call(element, "id")
  }

  matchElementsInTree(tree: Element) {
    const match = this.matchElement(tree) ? [tree] : []
    const matches = Array.from(Element.prototype.querySelectorAll.call(tree, "[id]"))
    return match.concat(matches)
  }

  elementMatched(element: Element) {
    if (this.isObserving) this.syncElement(element)
  }

  elementUnmatched(element: Element) {
    if (this.isObserving) this.syncElement(element)
  }

  elementAttributeChanged(_element: Element, attributeName: string) {
    // Changing an [id] can add or remove a reference the browser resolves
    if (this.isObserving && attributeName == "id") forEachAriaMapping((name) => this.syncAttribute(name))
  }

  // Token list observer delegate

  tokenMatched({ element, attributeName }: Token) {
    if (element == this.element && isAriaAttributeName(attributeName)) {
      this.syncAttribute(attributeName)
    }
  }

  tokenUnmatched({ element, attributeName }: Token) {
    if (element == this.element && isAriaAttributeName(attributeName)) {
      this.syncAttribute(attributeName)
    }
  }

  // Private

  // The element observer watches the whole document, so ignore it while the
  // controller's element is detached (e.g. when an application stops without
  // disconnecting its controllers)
  private get isObserving() {
    return Reflect.get(Node.prototype, "isConnected", this.element)
  }

  // Sync the attributes that reference the element by its [id], and the ones
  // it is connected through, since an element that lost its [id] no longer
  // matches any reference
  private syncElement(element: Element) {
    const id = Element.prototype.getAttribute.call(element, "id")

    forEachAriaMapping((attributeName) => {
      const ids = tokenize(Element.prototype.getAttribute.call(this.element, attributeName) || "")

      if ((id && ids.includes(id)) || this.elementsByAttributeName.has(attributeName, element)) {
        this.syncAttribute(attributeName)
      }
    })
  }

  // Reconcile the connected elements with the elements the browser resolves
  // through ARIAMixin (e.g. `ariaLabelledByElements`)
  private syncAttribute(attributeName: AriaAttributeName) {
    const current = getAriaElements(this.element, attributeName)

    for (const element of this.elementsByAttributeName.getValuesForKey(attributeName)) {
      if (!current.includes(element)) {
        this.disconnectAriaElement(element, attributeName, ariaMapping[attributeName])
      }
    }

    for (const element of current) {
      this.connectAriaElement(element, attributeName)
    }
  }

  private connectAriaElement(element: Element, attributeName: AriaAttributeName) {
    if (!this.elementsByAttributeName.has(attributeName, element)) {
      this.elementsByAttributeName.add(attributeName, element)
      this.delegate.ariaElementConnected(element, attributeName, ariaMapping[attributeName])
    }
  }

  private disconnectAriaElement(element: Element, attributeName: AriaAttributeName, propertyName: AriaPropertyName) {
    if (this.elementsByAttributeName.has(attributeName, element)) {
      this.elementsByAttributeName.delete(attributeName, element)
      this.delegate.ariaElementDisconnected(element, attributeName, propertyName)
    }
  }

  private disconnectAllElements() {
    for (const attributeName of this.elementsByAttributeName.keys) {
      for (const element of this.elementsByAttributeName.getValuesForKey(attributeName)) {
        this.disconnectAriaElement(element, attributeName, ariaMapping[attributeName])
      }
    }
  }
}
