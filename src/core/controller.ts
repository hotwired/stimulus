import type { ActionEvent } from "./action_event"
import { Application } from "./application"
import { ClassPropertiesBlessing } from "./class_properties"
import { Constructor } from "./constructor"
import { Context, isConnectingFromObservation } from "./context"
import { Dispatcher } from "./dispatcher"
import { AriaElementPropertiesBlessing } from "./aria_element_properties"
import { OutletPropertiesBlessing } from "./outlet_properties"
import { TargetPropertiesBlessing } from "./target_properties"
import { ValuePropertiesBlessing, ValueDefinitionMap } from "./value_properties"

export type ControllerConstructor = Constructor<Controller>

type DispatchOptions = Partial<{
  target: Element | Window | Document
  detail: Object
  prefix: string
  bubbles: boolean
  cancelable: boolean
}>

export class Controller<ElementType extends Element = Element> {
  static blessings = [
    ClassPropertiesBlessing,
    TargetPropertiesBlessing,
    ValuePropertiesBlessing,
    OutletPropertiesBlessing,
    AriaElementPropertiesBlessing,
  ]

  static targets: string[] = []
  static outlets: string[] = []
  static values: ValueDefinitionMap = {}

  static get shouldLoad() {
    return true
  }

  static afterLoad(_identifier: string, _application: Application) {
    return
  }

  readonly context: Context

  constructor(context: Context) {
    this.context = context
  }

  get application() {
    return this.context.application
  }

  get scope() {
    return this.context.scope
  }

  get element() {
    return this.scope.element as ElementType
  }

  get identifier() {
    return this.scope.identifier
  }

  get targets() {
    return this.scope.targets
  }

  get outlets() {
    return this.scope.outlets
  }

  get ariaElements() {
    return this.scope.ariaElements
  }

  get classes() {
    return this.scope.classes
  }

  get data() {
    return this.scope.data
  }

  initialize() {
    // Override in your subclass to set up initial controller state
  }

  connect() {
    // Override in your subclass to respond when the controller is connected to the DOM
  }

  disconnect() {
    // Override in your subclass to respond when the controller is disconnected from the DOM
  }

  dispatch(
    eventName: string,
    {
      target = this.element,
      detail = {},
      prefix = this.identifier,
      bubbles = true,
      cancelable = true,
    }: DispatchOptions = {}
  ) {
    const type = prefix ? `${prefix}:${eventName}` : eventName
    const event = new CustomEvent(type, { detail, bubbles, cancelable })
    if (isConnectingFromObservation(this.context) && target === this.context.element) {
      Dispatcher.dispatchWithPendingActions(this.context.dispatcher, target, event)
    } else {
      target.dispatchEvent(event)
    }
    return event
  }

  actionHandlerMissing?(methodName: string, event: ActionEvent): unknown
}
