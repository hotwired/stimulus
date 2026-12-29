import type { ActionDescriptor } from "./action_descriptor"
import { parseActionDescriptorString, stringifyEventTarget } from "./action_descriptor"
import type { Token } from "../mutation-observers"
import type { Schema } from "./schema"
import { camelize } from "./string_helpers"
import { hasProperty } from "./utils"

const allModifiers = ["meta", "ctrl", "alt", "shift"]

export class Action {
  readonly element: Element
  readonly index: number
  readonly eventTarget: EventTarget
  readonly eventName: string
  readonly eventOptions: AddEventListenerOptions
  readonly identifier: string
  readonly methodName: string
  readonly keyFilter: string
  readonly schema: Schema

  static forToken(token: Token, schema: Schema) {
    return new this(token.element, token.index, parseActionDescriptorString(token.content), schema)
  }

  constructor(element: Element, index: number, descriptor: Partial<ActionDescriptor>, schema: Schema) {
    this.element = element
    this.index = index
    this.eventTarget = descriptor.eventTarget || element
    this.eventName = descriptor.eventName || getDefaultEventNameForElement(element) || error("missing event name")
    this.eventOptions = descriptor.eventOptions || {}
    this.identifier = descriptor.identifier || error("missing identifier")
    this.methodName = descriptor.methodName || error("missing method name")
    this.keyFilter = descriptor.keyFilter || ""
    this.schema = schema
  }

  toString() {
    const eventFilter = this.keyFilter ? `.${this.keyFilter}` : ""
    const eventTarget = this.eventTargetName ? `@${this.eventTargetName}` : ""
    return `${this.eventName}${eventFilter}${eventTarget}->${this.identifier}#${this.methodName}`
  }

  shouldIgnoreKeyboardEvent(event: Event): boolean {
    if (!this.keyFilter) {
      return false
    }

    // Chrome dispatches a plain Event, not a KeyboardEvent, when the user accepts an autocomplete suggestion
    if (!(event instanceof KeyboardEvent)) {
      return true
    }

    const filters = this.keyFilter.split("+")
    if (this.keyFilterDissatisfied(event, filters)) {
      return true
    }

    const standardFilter = filters.filter((key) => !allModifiers.includes(key))[0]
    if (!standardFilter) {
      // missing non modifier key
      return false
    }

    if (!hasProperty(this.keyMappings, standardFilter)) {
      error(`contains unknown key filter: ${this.keyFilter}`)
    }

    const mappedKey = this.keyMappings[standardFilter].toLowerCase()
    const eventKey = event.key.toLowerCase()
    if (mappedKey === eventKey) {
      return false
    }

    if (!matchesPhysicalLetter(event, mappedKey)) {
      return true
    }

    return Object.getOwnPropertyNames(this.keyMappings).some((filter) => {
      const value = this.keyMappings[filter]
      return typeof value === "string" && value.toLowerCase() === eventKey
    })
  }

  shouldIgnoreMouseEvent(event: MouseEvent): boolean {
    if (!this.keyFilter) {
      return false
    }

    const filters = [this.keyFilter]
    if (this.keyFilterDissatisfied(event, filters)) {
      return true
    }

    return false
  }

  get params() {
    const params: { [key: string]: any } = {}
    const pattern = new RegExp(`^data-${this.identifier}-(.+)-param$`, "i")

    for (const { name, value } of Array.from(this.element.attributes)) {
      const match = name.match(pattern)
      const key = match && match[1]
      if (key) {
        params[camelize(key)] = typecast(value)
      }
    }
    return params
  }

  private get eventTargetName() {
    return stringifyEventTarget(this.eventTarget)
  }

  private get keyMappings() {
    return this.schema.keyMappings
  }

  private keyFilterDissatisfied(event: KeyboardEvent | MouseEvent, filters: Array<string>): boolean {
    const [meta, ctrl, alt, shift] = allModifiers.map((modifier) => filters.includes(modifier))

    return event.metaKey !== meta || event.ctrlKey !== ctrl || event.altKey !== alt || event.shiftKey !== shift
  }
}

const defaultEventNames: { [tagName: string]: (element: Element) => string } = {
  a: () => "click",
  button: () => "click",
  form: () => "submit",
  details: () => "toggle",
  input: (e) => (e.getAttribute("type") == "submit" ? "click" : "input"),
  select: () => "change",
  textarea: () => "input",
}

export function getDefaultEventNameForElement(element: Element): string | undefined {
  const tagName = element.tagName.toLowerCase()
  if (tagName in defaultEventNames) {
    return defaultEventNames[tagName](element)
  }
}

function error(message: string): never {
  throw new Error(message)
}

function typecast(value: any): any {
  try {
    return JSON.parse(value)
  } catch (o_O) {
    return value
  }
}

let nonLatinLetter: RegExp | null | undefined

function matchesPhysicalLetter(event: KeyboardEvent, mappedKey: string) {
  if (
    !/^[a-z]$/.test(mappedKey) ||
    event.code !== `Key${mappedKey.toUpperCase()}` ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.altKey ||
    event.getModifierState("AltGraph")
  ) {
    return false
  }

  if (nonLatinLetter === undefined) {
    try {
      // Build this at runtime so older browsers can continue matching event.key.
      nonLatinLetter = new RegExp("^(?![\\p{Script=Latin}\\p{Script=Common}\\p{Script=Inherited}])\\p{Letter}$", "u")
    } catch {
      nonLatinLetter = null
    }
  }

  return nonLatinLetter?.test(event.key) ?? false
}
