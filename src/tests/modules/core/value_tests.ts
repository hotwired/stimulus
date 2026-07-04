import { ControllerTestCase } from "../../cases/controller_test_case"
import { ValueController } from "../../controllers/value_controller"

export default class ValueTests extends ControllerTestCase(ValueController) {
  fixtureHTML = `
    <div data-controller="${this.identifier}"
      data-${this.identifier}-shadowed-boolean-value="true"
      data-${this.identifier}-numeric-value="123"
      data-${this.identifier}-string-value="ok"
      data-${this.identifier}-ids-value="[1,2,3]"
      data-${this.identifier}-options-value='{"one":[2,3]}'
      data-${this.identifier}-tokens-value="one two three"
      data-${this.identifier}-time-24hr-value="true">
    </div>
  `

  "test string values"() {
    this.assert.deepEqual(this.controller.stringValue, "ok")

    this.controller.stringValue = "cool"
    this.assert.deepEqual(this.controller.stringValue, "cool")
    this.assert.deepEqual(this.get("string-value"), "cool")
  }

  "test numeric values"() {
    this.assert.deepEqual(this.controller.numericValue, 123)

    this.controller.numericValue = 456
    this.assert.deepEqual(this.controller.numericValue, 456)
    this.assert.deepEqual(this.get("numeric-value"), "456")

    this.controller.numericValue = "789" as any
    this.assert.deepEqual(this.controller.numericValue, 789)

    this.controller.numericValue = 1.23
    this.assert.deepEqual(this.controller.numericValue, 1.23)
    this.assert.deepEqual(this.get("numeric-value"), "1.23")

    this.controller.numericValue = Infinity
    this.assert.deepEqual(this.controller.numericValue, Infinity)
    this.assert.deepEqual(this.get("numeric-value"), "Infinity")

    this.controller.numericValue = "garbage" as any
    this.assert.ok(isNaN(this.controller.numericValue))
    this.assert.equal(this.get("numeric-value"), "garbage")

    this.controller.numericValue = "" as any
    this.assert.equal(this.controller.numericValue, 0)
    this.assert.equal(this.get("numeric-value"), "")

    // Number values should support Numeric separators
    this.set("numeric-value", "7_150")
    this.assert.equal(this.controller.numericValue, 7150)

    // Number values should be written simply, without Numeric separators
    this.controller.numericValue = 10500
    this.assert.deepEqual(this.get("numeric-value"), "10500")
  }

  "test boolean values"() {
    this.assert.deepEqual(this.controller.shadowedBooleanValue, true)

    this.controller.shadowedBooleanValue = false
    this.assert.deepEqual(this.controller.shadowedBooleanValue, false)
    this.assert.deepEqual(this.get("shadowed-boolean-value"), "false")

    this.controller.shadowedBooleanValue = "" as any
    this.assert.deepEqual(this.controller.shadowedBooleanValue, true)
    this.assert.deepEqual(this.get("shadowed-boolean-value"), "")

    this.controller.shadowedBooleanValue = 0 as any
    this.assert.deepEqual(this.controller.shadowedBooleanValue, false)
    this.assert.deepEqual(this.get("shadowed-boolean-value"), "0")

    this.controller.shadowedBooleanValue = 1 as any
    this.assert.deepEqual(this.controller.shadowedBooleanValue, true)
    this.assert.deepEqual(this.get("shadowed-boolean-value"), "1")

    this.controller.shadowedBooleanValue = "False" as any
    this.assert.deepEqual(this.controller.shadowedBooleanValue, false)
    this.assert.deepEqual(this.get("shadowed-boolean-value"), "False")
  }

  "test array values"() {
    this.assert.deepEqual(this.controller.idsValue, [1, 2, 3])

    this.controller.idsValue.push(4)
    this.assert.deepEqual(this.controller.idsValue, [1, 2, 3])

    this.controller.idsValue = []
    this.assert.deepEqual(this.controller.idsValue, [])
    this.assert.deepEqual(this.get("ids-value"), "[]")

    this.controller.idsValue = null as any
    this.assert.throws(() => this.controller.idsValue)

    this.controller.idsValue = {} as any
    this.assert.throws(() => this.controller.idsValue)

    // Restore the value before the observer can deliver an invalid value to the change callback.
    this.controller.idsValue = [1, 2, 3]
  }

  "test object values"() {
    const originalOptions = this.controller.optionsValue
    this.assert.deepEqual(originalOptions, { one: [2, 3] })

    this.controller.optionsValue["one"] = 0
    this.assert.deepEqual(this.controller.optionsValue, { one: [2, 3] })

    this.controller.optionsValue = {}
    this.assert.deepEqual(this.controller.optionsValue, {})
    this.assert.deepEqual(this.get("options-value"), "{}")

    this.controller.optionsValue = null as any
    this.assert.throws(() => this.controller.optionsValue)

    this.controller.optionsValue = [] as any
    this.assert.throws(() => this.controller.optionsValue)

    // Restore the value before the observer can deliver an invalid value to the change callback.
    this.controller.optionsValue = originalOptions
  }

  "test list values"() {
    this.assert.ok(this.controller.tokensValue instanceof DOMTokenList)
    this.assert.deepEqual(Array.from(this.controller.tokensValue), ["one", "two", "three"])
    this.assert.notStrictEqual(this.controller.tokensValue, this.controller.tokensValue)

    this.controller.tokensValue.add("four")
    this.assert.deepEqual(this.get("tokens-value"), "one two three")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), ["one", "two", "three"])

    this.controller.tokensValue = ["x", "y", "x"]
    this.assert.deepEqual(this.get("tokens-value"), "x y")

    const source = document.createElement("div")
    source.className = "p q p"
    this.controller.tokensValue = source.classList
    this.assert.deepEqual(this.get("tokens-value"), "p q")

    const nbsp = "\u00A0"
    this.set("tokens-value", `a${nbsp}b c`)
    this.assert.deepEqual(Array.from(this.controller.tokensValue), [`a${nbsp}b`, "c"])
    this.controller.tokensValue = [`a${nbsp}b`]
    this.assert.deepEqual(this.get("tokens-value"), `a${nbsp}b`)

    this.controller.tokensValue = new Array(200_000).fill("a")
    this.assert.deepEqual(this.get("tokens-value"), "a")

    this.assert.throws(
      () => (this.controller.tokensValue = ["ok", "bad token"]),
      (e: any) => e.name === "InvalidCharacterError"
    )
    this.assert.deepEqual(this.get("tokens-value"), "a")
    this.assert.throws(
      () => (this.controller.tokensValue = [""]),
      (e: any) => e.name === "SyntaxError"
    )
    this.assert.throws(() => (this.controller.tokensValue = "not an array" as any), TypeError)
    this.assert.throws(() => (this.controller.tokensValue = null as any), TypeError)
  }

  "test list values are parsed like a class attribute"() {
    this.set("tokens-value", "b a b c a")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), ["b", "a", "c"])

    this.set("tokens-value", "  one\t two\n  three   ")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), ["one", "two", "three"])

    this.set("tokens-value", "")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), [])

    this.set("tokens-value", "   ")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), [])

    this.controller.tokensValue = [1, 2] as any
    this.assert.deepEqual(this.get("tokens-value"), "1 2")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), ["1", "2"])

    this.controller.tokensValue = []
    this.assert.deepEqual(this.get("tokens-value"), "")
    this.assert.deepEqual(Array.from(this.controller.tokensValue), [])
  }

  "test assigning many distinct list tokens"() {
    const tokens = Array.from({ length: 20000 }, (_, i) => `t${i}`)
    this.controller.tokensValue = tokens
    const attribute = this.get("tokens-value")!
    this.assert.ok(attribute.startsWith("t0 t1 "))
    this.assert.ok(attribute.endsWith(" t19999"))
    this.assert.equal(this.controller.tokensValue.length, 20000)
  }

  "test assigning a DOMTokenList lookalike throws"() {
    this.controller.tokensValue = ["kept"]
    this.assert.throws(() => (this.controller.tokensValue = { [Symbol.toStringTag]: "DOMTokenList" } as any), TypeError)
    this.assert.deepEqual(this.get("tokens-value"), "kept")
  }

  "test assigning a DOMTokenList from another window"() {
    const iframe = document.createElement("iframe")
    this.fixtureElement.appendChild(iframe)
    const source = iframe.contentDocument!.createElement("div")
    source.className = "r s r"
    this.controller.tokensValue = source.classList
    this.assert.deepEqual(this.get("tokens-value"), "r s")
  }

  async "test changed callbacks when an empty list attribute is removed"() {
    this.controller.tokensValue = []
    await this.nextFrame
    const count = this.controller.loggedTokensValues.length
    this.controller.tokensValue = undefined
    await this.nextFrame
    this.assert.equal(this.controller.loggedTokensValues.length, count + 1)
    this.assert.deepEqual(this.controller.loggedTokensValues[count], [])
    this.assert.deepEqual(this.controller.oldLoggedTokensValues[count], [])
  }

  "test accessing a string value returns the empty string when the attribute is missing"() {
    this.controller.stringValue = undefined as any
    this.assert.notOk(this.has("string-value"))
    this.assert.deepEqual(this.controller.stringValue, "")
  }

  "test accessing a numeric value returns zero when the attribute is missing"() {
    this.controller.numericValue = undefined as any
    this.assert.notOk(this.has("numeric-value"))
    this.assert.deepEqual(this.controller.numericValue, 0)
  }

  "test accessing a boolean value returns false when the attribute is missing"() {
    this.controller.shadowedBooleanValue = undefined as any
    this.assert.notOk(this.has("shadowed-boolean-value"))
    this.assert.deepEqual(this.controller.shadowedBooleanValue, false)
  }

  "test accessing an array value returns an empty array when the attribute is missing"() {
    this.controller.idsValue = undefined as any
    this.assert.notOk(this.has("ids-value"))
    this.assert.deepEqual(this.controller.idsValue, [])

    this.controller.idsValue.push(1)
    this.assert.deepEqual(this.controller.idsValue, [])
  }

  "test accessing an object value returns an empty object when the attribute is missing"() {
    this.controller.optionsValue = undefined as any
    this.assert.notOk(this.has("options-value"))
    this.assert.deepEqual(this.controller.optionsValue, {})

    this.controller.optionsValue.hello = true
    this.assert.deepEqual(this.controller.optionsValue, {})
  }

  "test accessing a list value returns an empty DOMTokenList when the attribute is missing"() {
    this.controller.tokensValue = undefined
    this.assert.notOk(this.has("tokens-value"))
    this.assert.ok(this.controller.tokensValue instanceof DOMTokenList)
    this.assert.equal(this.controller.tokensValue.length, 0)

    this.controller.tokensValue.add("x")
    this.assert.equal(this.controller.tokensValue.length, 0)
  }

  async "test changed callbacks"() {
    this.assert.deepEqual(this.controller.loggedNumericValues, [123])
    this.assert.deepEqual(this.controller.oldLoggedNumericValues, [0])

    this.controller.numericValue = 0
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedNumericValues, [123, 0])
    this.assert.deepEqual(this.controller.oldLoggedNumericValues, [0, 123])

    this.set("numeric-value", "1")
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedNumericValues, [123, 0, 1])
    this.assert.deepEqual(this.controller.oldLoggedNumericValues, [0, 123, 0])

    this.set("numeric-value", "")
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedNumericValues, [123, 0, 1, 0])
    this.assert.deepEqual(this.controller.oldLoggedNumericValues, [0, 123, 0, 1])

    this.set("numeric-value", "5")
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedNumericValues, [123, 0, 1, 0, 5])
    this.assert.deepEqual(this.controller.oldLoggedNumericValues, [0, 123, 0, 1, 0])
  }

  async "test changed callbacks receive a raw empty old value that JSON cannot decode"() {
    const errors: Error[] = []
    this.application.handleError = (error: Error) => {
      errors.push(error)
    }

    this.set("options-value", "")
    await this.nextFrame
    errors.length = 0
    const optionsCount = this.controller.optionsValues.length
    this.set("options-value", '{"a":1}')
    await this.nextFrame
    this.assert.deepEqual(errors, [])
    this.assert.deepEqual(this.controller.optionsValues.slice(optionsCount), [{ a: 1 }])
    this.assert.deepEqual(this.controller.oldOptionsValues.slice(optionsCount), [""])

    this.set("ids-value", "")
    await this.nextFrame
    errors.length = 0
    const idsCount = this.controller.idsValues.length
    this.set("ids-value", "[1]")
    await this.nextFrame
    this.assert.deepEqual(errors, [])
    this.assert.deepEqual(this.controller.idsValues.slice(idsCount), [[1]])
    this.assert.deepEqual(this.controller.oldIdsValues.slice(idsCount), [""])
  }

  async "test changed callbacks for object"() {
    this.assert.deepEqual(this.controller.optionsValues, [{ one: [2, 3] }])
    this.assert.deepEqual(this.controller.oldOptionsValues, [{}])

    this.controller.optionsValue = { person: { name: "John", age: 42, active: true } }
    await this.nextFrame
    this.assert.deepEqual(this.controller.optionsValues, [
      { one: [2, 3] },
      { person: { name: "John", age: 42, active: true } },
    ])
    this.assert.deepEqual(this.controller.oldOptionsValues, [{}, { one: [2, 3] }])

    this.set("options-value", "{}")
    await this.nextFrame
    this.assert.deepEqual(this.controller.optionsValues, [
      { one: [2, 3] },
      { person: { name: "John", age: 42, active: true } },
      {},
    ])
    this.assert.deepEqual(this.controller.oldOptionsValues, [
      {},
      { one: [2, 3] },
      { person: { name: "John", age: 42, active: true } },
    ])
  }

  async "test changed callbacks for list"() {
    this.assert.deepEqual(this.controller.loggedTokensValues, [["one", "two", "three"]])
    this.assert.deepEqual(this.controller.oldLoggedTokensValues, [[]])

    this.controller.tokensValue = ["four"]
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedTokensValues, [["one", "two", "three"], ["four"]])
    this.assert.deepEqual(this.controller.oldLoggedTokensValues, [[], ["one", "two", "three"]])

    this.set("tokens-value", "five six")
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedTokensValues, [["one", "two", "three"], ["four"], ["five", "six"]])
    this.assert.deepEqual(this.controller.oldLoggedTokensValues, [[], ["one", "two", "three"], ["four"]])
    this.assert.ok(this.controller.tokensValueChangedTypes.every(Boolean))
  }

  async "test default values trigger changed callbacks"() {
    this.assert.deepEqual(this.controller.loggedMissingStringValues, [""])
    this.assert.deepEqual(this.controller.oldLoggedMissingStringValues, [undefined])

    this.controller.missingStringValue = "hello"
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedMissingStringValues, ["", "hello"])
    this.assert.deepEqual(this.controller.oldLoggedMissingStringValues, [undefined, ""])

    this.controller.missingStringValue = undefined as any
    await this.nextFrame
    this.assert.deepEqual(this.controller.loggedMissingStringValues, ["", "hello", ""])
    this.assert.deepEqual(this.controller.oldLoggedMissingStringValues, [undefined, "", "hello"])
  }

  async "test changed callbacks fire when an empty value attribute is removed"() {
    this.controller.missingStringValue = ""
    await this.nextFrame
    const count = this.controller.loggedMissingStringValues.length

    this.controller.missingStringValue = undefined as any
    await this.nextFrame

    this.assert.equal(this.controller.loggedMissingStringValues.length, count + 1)
    this.assert.equal(this.controller.loggedMissingStringValues[count], "")
    this.assert.equal(this.controller.oldLoggedMissingStringValues[count], "")
  }

  async "test reconnecting after an empty value attribute was removed fires one changed callback"() {
    const controller = this.controller
    controller.missingStringValue = ""
    await this.nextFrame
    const count = controller.loggedMissingStringValues.length

    await this.removeWhileDisconnected(`data-${this.identifier}-missing-string-value`)

    this.assert.equal(controller.loggedMissingStringValues.length, count + 1)
    this.assert.equal(controller.loggedMissingStringValues[count], "")
    this.assert.equal(controller.oldLoggedMissingStringValues[count], "")
  }

  async "test reconnecting after a value attribute was removed fires one changed callback"() {
    const controller = this.controller
    const count = controller.loggedNumericValues.length

    await this.removeWhileDisconnected(`data-${this.identifier}-numeric-value`)

    this.assert.equal(controller.loggedNumericValues.length, count + 1)
    this.assert.equal(controller.loggedNumericValues[count], 0)
    this.assert.equal(controller.oldLoggedNumericValues[count], 123)
  }

  async removeWhileDisconnected(attributeName: string) {
    const element = this.controller.element
    element.setAttribute("data-controller", "")
    await this.nextFrame
    element.removeAttribute(attributeName)
    element.setAttribute("data-controller", this.identifiers[0])
    await this.nextFrame
  }

  async "test changed callbacks fire when an empty JSON value attribute is removed"() {
    const errors: Error[] = []
    this.application.handleError = (error: Error) => {
      errors.push(error)
    }

    this.set("ids-value", "")
    await this.nextFrame
    errors.length = 0
    const count = this.controller.idsValues.length

    this.element.removeAttribute(this.attr("ids-value"))
    await this.nextFrame

    this.assert.deepEqual(errors, [])
    this.assert.deepEqual(this.controller.idsValues.slice(count), [[]])
    this.assert.deepEqual(this.controller.oldIdsValues.slice(count), [""])
  }

  "test keys may be specified in kebab-case"() {
    this.assert.equal(this.controller.time24hrValue, true)
  }

  has(name: string) {
    return this.element.hasAttribute(this.attr(name))
  }

  get(name: string) {
    return this.element.getAttribute(this.attr(name))
  }

  set(name: string, value: string) {
    return this.element.setAttribute(this.attr(name), value)
  }

  attr(name: string) {
    return `data-${this.identifier}-${name}`
  }

  get element() {
    return this.controller.element
  }
}
