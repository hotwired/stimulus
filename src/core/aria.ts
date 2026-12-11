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
 */
export function getAriaElements(element: Element, attributeName: AriaAttributeName): Element[] {
  const property = ariaMapping[attributeName]
  const reflected = element as unknown as Record<string, Element | readonly Element[] | null | undefined>
  const pluralName = `${property}Elements`
  const singularName = `${property}Element`

  if (pluralName in reflected) return Array.from((reflected[pluralName] as readonly Element[] | null) || [])

  if (singularName in reflected) {
    const singular = reflected[singularName] as Element | null
    return singular ? [singular] : []
  }

  return getElementsByIdReference(element, attributeName)
}

function getElementsByIdReference(element: Element, attributeName: AriaAttributeName): Element[] {
  const root = element.getRootNode() as Document | ShadowRoot
  const ids = (element.getAttribute(attributeName) || "").split(/\s+/).filter((id) => id)
  const elements: Element[] = []

  for (const id of ids) {
    const related = root.getElementById?.(id)

    if (related && !elements.includes(related)) elements.push(related)
  }

  return elements
}
