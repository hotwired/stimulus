import type { Context } from "./context"
import { promiseForResult } from "./error_handler"
import type { StringMapObserverDelegate } from "../mutation-observers"
import { StringMapObserver } from "../mutation-observers"
import { foldsAttributeNames, lowercaseASCII } from "../mutation-observers/attribute_name"
import type { ValueDescriptor, ValueDescriptorMap } from "./value_properties"
import { capitalize } from "./string_helpers"

export class ValueObserver implements StringMapObserverDelegate {
  readonly context: Context
  readonly receiver: any
  private stringMapObserver: StringMapObserver
  private valueDescriptorMap: ValueDescriptorMap
  private lowercaseValueDescriptorMap?: ValueDescriptorMap
  private keysRemovedWhileStarting?: Set<string>

  constructor(context: Context, receiver: any) {
    this.context = context
    this.receiver = receiver
    this.stringMapObserver = new StringMapObserver(this.element, this)
    this.valueDescriptorMap = (this.controller as any).valueDescriptorMap

    for (const attributeName of Object.keys(this.valueDescriptorMap)) {
      const lowercaseName = lowercaseASCII(attributeName)
      if (lowercaseName !== attributeName) {
        const lowercaseMap = (this.lowercaseValueDescriptorMap ??= Object.create(null))
        lowercaseMap[lowercaseName] = this.valueDescriptorMap[attributeName]
      }
    }
  }

  start() {
    this.keysRemovedWhileStarting = new Set()
    try {
      this.stringMapObserver.start()
      this.invokeChangedCallbacksForDefaultValues(this.keysRemovedWhileStarting)
    } finally {
      this.keysRemovedWhileStarting = undefined
    }
  }

  stop() {
    this.stringMapObserver.stop()
  }

  get element() {
    return this.context.element
  }

  get controller() {
    return this.context.controller
  }

  // String map observer delegate

  getStringMapKeyForAttribute(attributeName: string) {
    return this.valueDescriptorForAttribute(attributeName)?.name
  }

  stringMapKeyAdded(key: string, attributeName: string) {
    const descriptor = this.valueDescriptorForAttribute(attributeName)!

    if (!this.hasValue(key)) {
      this.invokeChangedCallback(key, descriptor.writer(this.receiver[key]), descriptor.writer(descriptor.defaultValue))
    }
  }

  stringMapValueChanged(value: string, name: string, oldValue: string) {
    const descriptor = this.valueDescriptorNameMap[name]

    if (value === null) return

    if (oldValue === null) {
      oldValue = descriptor.writer(descriptor.defaultValue)
    }

    this.invokeChangedCallback(name, value, oldValue)
  }

  stringMapKeyRemoved(key: string, attributeName: string, oldValue: string) {
    const descriptor = this.valueDescriptorNameMap[key]
    this.keysRemovedWhileStarting?.add(key)

    if (this.hasValue(key)) {
      this.invokeChangedCallback(key, descriptor.writer(this.receiver[key]), oldValue)
    } else {
      this.invokeChangedCallback(key, descriptor.writer(descriptor.defaultValue), oldValue)
    }
  }

  // A key removed while the controller was disconnected was already reported by the refresh in
  // start(), with its previous value; skip it here so the changed callback doesn't fire twice.
  private invokeChangedCallbacksForDefaultValues(reportedKeys: Set<string>) {
    for (const { key, name, defaultValue, writer } of this.valueDescriptors) {
      if (defaultValue != undefined && !this.controller.data.has(key) && !reportedKeys.has(name)) {
        this.invokeChangedCallback(name, writer(defaultValue), undefined)
      }
    }
  }

  private invokeChangedCallback(name: string, rawValue: string, rawOldValue: string | undefined) {
    const changedMethodName = `${name}Changed`

    try {
      const changedMethod = this.receiver[changedMethodName]
      if (typeof changedMethod == "function") {
        const descriptor = this.valueDescriptorNameMap[name]
        const value = descriptor.reader(rawValue)
        let oldValue = rawOldValue

        if (rawOldValue !== undefined) {
          try {
            oldValue = descriptor.reader(rawOldValue)
          } catch (error) {
            // JSON readers can't decode "", so pass it through as before.
            if (rawOldValue !== "") throw error
          }
        }

        const result = changedMethod.call(this.receiver, value, oldValue)
        promiseForResult(result)?.catch((error) => this.handleChangedCallbackError(error, name))
      }
    } catch (error: any) {
      this.handleChangedCallbackError(error, name)
    }
  }

  private handleChangedCallbackError(error: Error, name: string) {
    try {
      if (error instanceof TypeError) {
        error.message = `Stimulus Value "${this.context.identifier}.${name}" - ${error.message}`
      }
    } catch {
      // Formatting an error must not suppress the original report.
    }

    this.context.handleError(error, `invoking "${name}Changed"`)
  }

  private valueDescriptorForAttribute(attributeName: string): ValueDescriptor | undefined {
    if (attributeName in this.valueDescriptorMap) {
      return this.valueDescriptorMap[attributeName]
    }

    const descriptor = this.lowercaseValueDescriptorMap?.[attributeName]
    if (descriptor && foldsAttributeNames(this.element)) {
      return descriptor
    }
  }

  private get valueDescriptors() {
    const { valueDescriptorMap } = this
    return Object.keys(valueDescriptorMap).map((key) => valueDescriptorMap[key])
  }

  private get valueDescriptorNameMap() {
    const descriptors: { [type: string]: ValueDescriptor } = {}

    Object.keys(this.valueDescriptorMap).forEach((key) => {
      const descriptor = this.valueDescriptorMap[key]
      descriptors[descriptor.name] = descriptor
    })

    return descriptors
  }

  private hasValue(attributeName: string) {
    const descriptor = this.valueDescriptorNameMap[attributeName]
    const hasMethodName = `has${capitalize(descriptor.name)}`

    return this.receiver[hasMethodName]
  }
}
