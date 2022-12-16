import { Scope } from "./scope"
import { AriaAttributeName, getAriaElements } from "./aria"

export class AriaElementSet {
  readonly scope: Scope

  constructor(scope: Scope) {
    this.scope = scope
  }

  has(attributeName: AriaAttributeName) {
    const element = this.find(attributeName)

    return element != null
  }

  find(...attributeNames: AriaAttributeName[]) {
    const [element] = this.findAll(...attributeNames)

    return element || null
  }

  findAll(...attributeNames: AriaAttributeName[]) {
    return attributeNames.reduce(
      (elements, attributeName) => [...elements, ...getAriaElements(this.scope.element, attributeName)],
      [] as Element[]
    )
  }
}
