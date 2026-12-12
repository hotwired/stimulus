import { ControllerTestCase } from "../../cases/controller_test_case"

export default class MemoryTests extends ControllerTestCase() {
  controllerElement!: Element

  async setup() {
    this.controllerElement = this.controller.element
  }

  fixtureHTML = `
    <div data-controller="${this.identifier}">
      <button data-action="${this.identifier}#doLog">Log</button>
      <button data-action="${this.identifier}#doAlert">Alert</button>
    </div>
  `

  async "test removing a controller clears dangling eventListeners"() {
    this.assert.equal(this.application.dispatcher.eventListeners.length, 2)
    this.fixtureElement.removeChild(this.controllerElement)
    await this.nextFrame
    this.assert.equal(this.application.dispatcher.eventListeners.length, 0)
  }

  async "test removing an action element while its controller remains clears dangling eventListeners"() {
    this.assert.equal(this.application.dispatcher.eventListeners.length, 2)
    await this.remove("button[data-action$='#doLog']")
    this.assert.equal(this.application.dispatcher.eventListeners.length, 1)
  }
}
