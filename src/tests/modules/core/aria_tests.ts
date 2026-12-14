import { ControllerTestCase } from "../../cases/controller_test_case"
import { AriaController } from "../../controllers/aria_controller"
import { Controller } from "../../../core/controller"
import { capitalize } from "../../../core/string_helpers"

export default class AriaTests extends ControllerTestCase(AriaController) {
  identifier = ["aria"]
  fixtureHTML = `
    <div id="controller"></div>
    <div id="a"></div>
    <div id="b"></div>
  `

  async "test defines dynamic Element properties"() {
    const propertyNames = [
      "ariaActiveDescendant",
      "ariaDetails",
      "ariaErrorMessage",
      "ariaControls",
      "ariaDescribedBy",
      "ariaFlowTo",
      "ariaLabelledBy",
      "ariaOwns",
    ]
    const controllerElement = this.findElement("#controller")
    await this.setAttribute(controllerElement, "data-controller", "aria")

    for (const property of propertyNames) {
      this.assert.ok(
        `has${capitalize(property)}Element` in this.controller,
        `expected controller to define has${capitalize(property)}Element`
      )
      this.assert.ok(`${property}Element` in this.controller, `expected controller to define ${property}Element`)
      this.assert.ok(`${property}Elements` in this.controller, `expected controller to define ${property}Elements`)
    }
  }

  async "test invokes ariaControlsElementConnected when setting [aria-controls] attribute"() {
    const controllerElement = this.findElement("#controller")
    const element = this.findElement("#a")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")

    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-controls"), [element])
  }

  async "test invokes ariaControlsElementDisconnected when removing [aria-controls] attribute"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")
    await this.removeAttribute(controllerElement, "aria-controls")

    this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-controls"), [this.findElement("#a")])
  }

  async "test invokes ariaControlsElementConnected when the controller connects"() {
    const controllerElement = this.findElement("#controller")
    const element = this.findElement("#a")

    await this.setAttribute(controllerElement, "aria-controls", "a")
    await this.setAttribute(controllerElement, "data-controller", "aria")

    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-controls"), [element])
  }

  async "test invokes ariaControlsElementDisconnected when the controller disconnects"() {
    const controllerElement = this.findElement("#controller")
    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")

    const removed = this.controller.removed
    await this.removeAttribute(controllerElement, "data-controller")

    this.assert.deepEqual(removed.getValuesForKey("aria-controls"), [this.findElement("#a")])
  }

  async "test hasAriaControlsElement returns true when there is an element"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")

    this.assert.ok((this.controller as any)["hasAriaControlsElement"])
  }

  async "test hasAriaControlsElement returns false when there isn't an element"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")

    this.assert.notOk((this.controller as any)["hasAriaControlsElement"])
  }

  async "test ariaControlsElement returns the first element"() {
    const controllerElement = this.findElement("#controller")
    const element = this.findElement("#a")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")

    this.assert.equal((this.controller as any)["ariaControlsElement"], element)
  }

  async "test ariaControlsElements returns the list of elements"() {
    const controllerElement = this.findElement("#controller")
    const a = this.findElement("#a")
    const b = this.findElement("#b")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "b c a")

    this.assert.deepEqual((this.controller as any)["ariaControlsElements"], [b, a])
  }

  async "test invokes ariaControlsElementConnected when an element referenced by [aria-controls] connects"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "c")

    this.fixtureElement.insertAdjacentHTML("beforeend", `<div id="c"></div>`)
    await this.nextFrame

    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-controls"), [this.findElement("#c")])
  }

  async "test invokes ariaControlsElementDisconnected when an element referenced by [aria-controls] disconnects"() {
    const controllerElement = this.findElement("#controller")
    const c = Object.assign(document.createElement("div"), { id: "c" })

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "c")
    this.fixtureElement.append(c)
    await this.nextFrame
    await this.remove(c)

    this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-controls"), [c])
  }

  async "test invokes ariaControlsElementConnected when adding [aria-controls] token"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a b")

    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-controls"), [
      this.findElement("#a"),
      this.findElement("#b"),
    ])
  }

  async "test invokes ariaDescribedByElementConnected when adding [aria-describedby] token"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-describedby", "a b")

    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-describedby"), [
      this.findElement("#a"),
      this.findElement("#b"),
    ])
  }

  async "test invokes ariaControlsElementDisconnected when removing [aria-controls] token"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "b a")
    await this.setAttribute(controllerElement, "aria-controls", "b")

    this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-controls"), [this.findElement("#a")])
  }

  async "test invokes ariaDescribedByElementDisconnected when removing [aria-describedby] token"() {
    const controllerElement = this.findElement("#controller")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-describedby", "b a")
    await this.setAttribute(controllerElement, "aria-describedby", "b")

    this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-describedby"), [this.findElement("#a")])
  }

  async "test does not loop infinitely when a callback writes to the attribute"() {
    const controllerElement = this.findElement("#controller")
    const a = this.findElement("#a")
    const b = this.findElement("#b")

    void this.setAttribute(controllerElement, "data-controller", "aria")
    void this.setAttribute(controllerElement, "aria-owns", "a")
    await this.nextFrame

    this.assert.equal(controllerElement.getAttribute("aria-owns"), "controller a b")
    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-owns"), [a, controllerElement, b])
  }

  async "test invokes ariaControlsElementConnected and Disconnected when a referenced element's [id] changes"() {
    const controllerElement = this.findElement("#controller")
    const a = this.findElement("#a")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "c")
    await this.setAttribute(a, "id", "c")

    this.assert.deepEqual(this.controller.added.getValuesForKey("aria-controls"), [a])

    await this.setAttribute(a, "id", "a")

    this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-controls"), [a])
  }

  async "test invokes ariaControlsElementDisconnected when a referenced element's [id] is removed"() {
    const controllerElement = this.findElement("#controller")
    const a = this.findElement("#a")

    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")
    await this.removeAttribute(a, "id")

    this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-controls"), [a])
    this.assert.deepEqual((this.controller as any)["ariaControlsElements"], [])
  }

  async "test resolves elements and invokes callbacks when form controls shadow element properties"() {
    const errors = await this.collectErrors(async () => {
      await this.renderFixture(`
        <form id="controller" aria-controls="a c" data-controller="aria">
          <input name="getAttribute">
          <input name="getRootNode">
          <input name="constructor">
          <input name="ariaControlsElements">
        </form>
        <div id="a"></div>
      `)
      const c = document.createElement("form")
      c.setAttribute("id", "c")
      c.innerHTML = `<input name="id"><input name="getAttribute">`

      await this.appendChild(this.fixtureElement, c)
      this.assert.deepEqual((this.controller as any)["ariaControlsElements"], [this.findElement("#a"), c])

      await this.remove(c)
      this.assert.deepEqual((this.controller as any)["ariaControlsElements"], [this.findElement("#a")])
      this.assert.deepEqual(this.controller.added.getValuesForKey("aria-controls"), [this.findElement("#a"), c])
      this.assert.deepEqual(this.controller.removed.getValuesForKey("aria-controls"), [c])
    })

    this.assert.deepEqual(errors, [])
  }

  async "test does not invoke callbacks after the application stops and the element is removed"() {
    const controllerElement = this.findElement("#controller")
    await this.setAttribute(controllerElement, "data-controller", "aria")
    await this.setAttribute(controllerElement, "aria-controls", "a")
    const { removed } = this.controller

    this.application.stop()
    await this.remove(controllerElement)
    await this.remove("#a")

    this.assert.deepEqual(removed.getValuesForKey("aria-controls"), [])
  }

  async "test reads elements without observing the document when the controller defines no callbacks"() {
    this.application.register("plain", class extends Controller {})
    const controllerElement = this.findElement("#controller")
    await this.setAttribute(controllerElement, "aria-controls", "c")
    await this.setAttribute(controllerElement, "data-controller", "plain")
    const [controller] = this.application.controllers

    this.assert.equal((controller.context as any).ariaElementObserver, undefined)
    this.assert.deepEqual((controller as any)["ariaControlsElements"], [])

    await this.appendChild(this.fixtureElement, Object.assign(document.createElement("div"), { id: "c" }))

    this.assert.deepEqual((controller as any)["ariaControlsElements"], [this.findElement("#c")])
  }

  private async collectErrors(callback: () => Promise<void>) {
    const errors: unknown[] = []
    const recordError = (event: ErrorEvent) => errors.push(event.error)
    window.addEventListener("error", recordError)
    try {
      await callback()
    } finally {
      window.removeEventListener("error", recordError)
    }
    return errors
  }
}
