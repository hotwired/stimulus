import { Controller } from "../../core/controller"
import type { ValueDefinitionMap, ValueDescriptorMap } from "../../core/value_properties"

class BaseValueController extends Controller {
  static values: ValueDefinitionMap = {
    shadowedBoolean: String,
    string: String,
    numeric: Number,
  }

  valueDescriptorMap!: ValueDescriptorMap
  stringValue!: string
  numericValue!: number
}

// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- typed accessors with differing get/set types
export interface ValueController {
  get tokensValue(): DOMTokenList
  set tokensValue(value: DOMTokenList | string[] | undefined)
}

// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- typed accessors with differing get/set types
export class ValueController extends BaseValueController {
  static values: ValueDefinitionMap = {
    shadowedBoolean: Boolean,
    missingString: String,
    ids: Array,
    options: Object,
    tokens: DOMTokenList,
    "time-24hr": Boolean,
  }

  shadowedBooleanValue!: boolean
  missingStringValue!: string
  idsValue!: any[]
  optionsValue!: { [key: string]: any }
  time24hrValue!: boolean

  loggedNumericValues: number[] = []
  oldLoggedNumericValues: any[] = []
  numericValueChanged(value: number, oldValue: any) {
    this.loggedNumericValues.push(value)
    this.oldLoggedNumericValues.push(oldValue)
  }

  loggedMissingStringValues: string[] = []
  oldLoggedMissingStringValues: any[] = []
  missingStringValueChanged(value: string, oldValue: any) {
    this.loggedMissingStringValues.push(value)
    this.oldLoggedMissingStringValues.push(oldValue)
  }

  idsValues: any[][] = []
  oldIdsValues: any[] = []
  idsValueChanged(value: any[], oldValue: any) {
    this.idsValues.push(value)
    this.oldIdsValues.push(oldValue)
  }

  optionsValues: Object[] = []
  oldOptionsValues: any[] = []
  optionsValueChanged(value: Object, oldValue: any) {
    this.optionsValues.push(value)
    this.oldOptionsValues.push(oldValue)
  }

  loggedTokensValues: string[][] = []
  oldLoggedTokensValues: any[] = []
  tokensValueChangedTypes: boolean[] = []
  tokensValueChanged(value: DOMTokenList, oldValue: any) {
    this.loggedTokensValues.push(Array.from(value))
    this.oldLoggedTokensValues.push(oldValue instanceof DOMTokenList ? Array.from(oldValue) : oldValue)
    this.tokensValueChangedTypes.push(value instanceof DOMTokenList)
  }
}
