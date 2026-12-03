import { registerDefaultEventName } from "../../../core"
import { LogControllerTestCase } from "../../cases/log_controller_test_case"
import { LogController } from "../../controllers/log_controller"

// must be done before the fixture element is constructed
registerDefaultEventName('some-element', 'click')

export default class ActionTests extends LogControllerTestCase {
  identifier = "c"
  fixtureHTML = `
    <div data-controller="c" data-action="keydown@window->c#log">
      <button data-action="c#log"><span>Log</span></button>
      <div id="outer" data-action="click->c#log">
        <div id="inner" data-controller="c" data-action="click->c#log keyup@window->c#log"></div>
      </div>
      <div id="multiple" data-action="click->c#log click->c#log2 mousedown->c#log"></div>
    </div>
    <div id="outside"></div>
    <svg id="svgRoot" data-controller="c" data-action="click->c#log">
      <circle id="svgChild" data-action="mousedown->c#log" cx="5" cy="5" r="5">
    </svg>
    <some-element data-controller="c" data-action="c#log">Hm</some-element>
  `

  async "test default event"() {
    await this.triggerEvent("button", "click")
    this.assertActions({ name: "log", eventType: "click" })
  }

  async "test default event on custom element"() {
    await this.triggerEvent("some-element", "click")
    this.assertActions({ name: "log", eventType: "click" })
  }

  async "test bubbling events"() {
    await this.triggerEvent("span", "click")
    this.assertActions({ eventType: "click", currentTarget: this.findElement("button") })
  }

  async "test bubbling events in a form with a control named contains"() {
    await this.renderFixture(`
      <form data-controller="c" data-action="click->c#log">
        <input>
        <button type="button">Log</button>
      </form>
    `)
    const [form, input] = this.findElements("form", "input")

    await this.setAttribute(input, "name", "contains")
    this.assert.strictEqual<unknown>(form.contains, input)

    await this.triggerEvent("button", "click")
    this.assertActions({ name: "log", eventType: "click", currentTarget: form })
  }

  async "test non-bubbling events"() {
    await this.triggerEvent("span", "click", { bubbles: false })
    this.assertNoActions()
    await this.triggerEvent("button", "click", { bubbles: false })
    this.assertActions({ eventType: "click" })
  }

  async "test nested actions"() {
    const innerController = this.controllers[1]
    await this.triggerEvent("#inner", "click")
    this.assert.ok(true)
    this.assertActions({ controller: innerController, eventType: "click" })
  }

  async "test nested actions on a form with a control named nodeType"() {
    const form = document.createElement("form")
    form.innerHTML = '<input name="nodeType">'
    this.findElement("#inner").appendChild(form)
    this.assert.strictEqual<unknown>(form.nodeType, form.firstElementChild)

    await this.triggerEvent(form, "click")
    this.assertActions({ controller: this.controllers[1], eventType: "click" })
  }

  async "test nested actions on an element from another window"() {
    const innerController = this.controllers[1]
    const iframe = document.createElement("iframe")
    document.body.appendChild(iframe)
    try {
      const foreignElement = iframe.contentDocument!.createElement("span")
      this.findElement("#inner").appendChild(foreignElement)
      this.assert.notOk(foreignElement instanceof Element)

      await this.triggerEvent(foreignElement, "click")
      this.assertActions({ controller: innerController, eventType: "click" })
    } finally {
      iframe.remove()
    }
  }

  async "test nested actions on a form from another window with a control named nodeType"() {
    const iframe = document.createElement("iframe")
    document.body.appendChild(iframe)
    try {
      const form = iframe.contentDocument!.createElement("form")
      form.innerHTML = '<input name="nodeType">'
      this.findElement("#inner").appendChild(form)
      this.assert.notOk(form instanceof Element)
      this.assert.strictEqual<unknown>(form.nodeType, form.firstElementChild)

      await this.triggerEvent(form, "click")
      this.assertActions({ controller: this.controllers[1], eventType: "click" })
    } finally {
      iframe.remove()
    }
  }

  async "test global actions"() {
    await this.triggerEvent("#outside", "keydown")
    this.assertActions({ name: "log", eventType: "keydown" })
  }

  async "test nested global actions"() {
    const innerController = this.controllers[1]
    await this.triggerEvent("#outside", "keyup")
    this.assertActions({ controller: innerController, eventType: "keyup" })
  }

  async "test multiple actions"() {
    await this.triggerEvent("#multiple", "mousedown")
    await this.triggerEvent("#multiple", "click")
    this.assertActions(
      { name: "log", eventType: "mousedown" },
      { name: "log", eventType: "click" },
      { name: "log2", eventType: "click" }
    )
  }

  async "test synchronous and asynchronous action errors are reported without delaying subsequent actions"() {
    const order: string[] = []
    const synchronousError = new Error("synchronous action error")
    const asynchronousError = new Error("asynchronous action error")
    const reports: { error: Error; message: string; detail: object }[] = []

    this.application.handleError = (error, message, detail) => {
      reports.push({ error, message, detail })
    }

    this.application.register(
      "errors",
      class extends LogController {
        async reject() {
          order.push("async action entered")
          await Promise.resolve()
          order.push("async action rejected")
          throw asynchronousError
        }

        fail() {
          order.push("sync action failed")
          throw synchronousError
        }

        next() {
          order.push("next action ran")
        }
      }
    )

    await this.renderFixture(`<button data-controller="errors" data-action="errors#reject errors#fail errors#next">`)

    const element = this.findElement("button")
    const controller = this.application.getControllerForElementAndIdentifier(element, "errors")
    const event = await this.triggerEvent(element, "click")

    this.assert.deepEqual(order, [
      "async action entered",
      "sync action failed",
      "next action ran",
      "async action rejected",
    ])
    this.assert.equal(reports.length, 2)
    this.assert.strictEqual(reports[0]?.error, synchronousError)
    this.assert.strictEqual(reports[1]?.error, asynchronousError)
    this.assert.equal(reports[1]?.message, 'Error invoking action "click->errors#reject"')
    this.assert.deepEqual(reports[1]?.detail, { identifier: "errors", controller, element, index: 0, event })
  }

  async "test actions on svg elements"() {
    await this.triggerEvent("#svgRoot", "click")
    await this.triggerEvent("#svgChild", "mousedown")
    this.assertActions({ name: "log", eventType: "click" }, { name: "log", eventType: "mousedown" })
  }
}
