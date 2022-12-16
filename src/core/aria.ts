import { tokenize } from "./string_helpers"

type ValueOf<T> = T[keyof T]

export const ariaMapping = {
  "aria-activedescendant": "ariaActiveDescendant",
  "aria-details": "ariaDetails",
  "aria-errormessage": "ariaErrorMessage",
  "aria-controls": "ariaControls",
  "aria-describedby": "ariaDescribedBy",
  "aria-flowto": "ariaFlowTo",
  "aria-labelledby": "ariaLabelledBy",
  "aria-owns": "ariaOwns",
} as const

export type AriaAttributeName = keyof typeof ariaMapping
export type AriaPropertyName = ValueOf<typeof ariaMapping>

export function isAriaAttributeName(attributeName: string): attributeName is AriaAttributeName {
  return attributeName in ariaMapping
}

export function forEachAriaMapping(callback: (attribute: AriaAttributeName, property: AriaPropertyName) => void) {
  for (const [attribute, property] of Object.entries(ariaMapping)) {
    callback(attribute as AriaAttributeName, property as AriaPropertyName)
  }
}

/**
 * Read the related elements through the browser's ARIAMixin reflection (e.g.
 * `ariaLabelledByElements`). `aria-activedescendant` only reflects a singular
 * `ariaActiveDescendantElement`. Browsers that do not (yet) implement a
 * property (e.g. Chrome's `ariaOwnsElements`) fall back to resolving the
 * attribute's IDs within the element's own tree scope, as the native
 * properties do.
 *
 * Every read goes through the prototypes, since named form controls can
 * shadow properties like `getAttribute` or `ariaLabelledByElements` on a
 * `<form>` element itself.
 */
export function getAriaElements(element: Element, attributeName: AriaAttributeName): Element[] {
  const property = ariaMapping[attributeName]
  const pluralName = `${property}Elements`
  const singularName = `${property}Element`

  if (pluralName in Element.prototype) {
    const plural = Reflect.get(Element.prototype, pluralName, element) as readonly Element[] | null
    return Array.from(plural || [])
  }

  if (singularName in Element.prototype) {
    const singular = Reflect.get(Element.prototype, singularName, element) as Element | null
    return singular ? [singular] : []
  }

  return getElementsByIdReference(element, attributeName)
}

function getElementsByIdReference(element: Element, attributeName: AriaAttributeName): Element[] {
  const root = Node.prototype.getRootNode.call(element)
  const ids = tokenize(Element.prototype.getAttribute.call(element, attributeName) || "")
  const elements: Element[] = []

  for (const id of ids) {
    const related = getElementByIdInRoot(root, id)

    if (related && !elements.includes(related)) elements.push(related)
  }

  return elements
}

function getElementByIdInRoot(root: Node, id: string): Element | null {
  switch (Reflect.get(Node.prototype, "nodeType", root)) {
    case Node.DOCUMENT_NODE:
      return Document.prototype.getElementById.call(root, id)
    case Node.DOCUMENT_FRAGMENT_NODE:
      return DocumentFragment.prototype.getElementById.call(root, id)
    default:
      // A detached element's root is an element, which has no tree scope to search
      return null
  }
}
