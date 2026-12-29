import { LogControllerTestCase } from "../../cases/log_controller_test_case"
import { LogController } from "../../controllers/log_controller"

export default class ControllerAttributeTests extends LogControllerTestCase {
  identifier = ["c", "d"]
  fixtureHTML = `<div data-controller="d"></div>`

  async "test adding an identifier before a connected controller does not reconnect it"() {
    const d = this.controllerFor("d")

    await this.setAttribute(this.element, "data-controller", "c d")

    this.assert.equal(this.controllerFor("d"), d)
    this.assert.equal(d.connectCount, 1)
    this.assert.equal(d.disconnectCount, 0)
    this.assert.equal(this.controllerFor("c").connectCount, 1)
  }

  async "test removing an identifier before a connected controller does not reconnect it"() {
    await this.setAttribute(this.element, "data-controller", "c d")
    const d = this.controllerFor("d")
    const c = this.controllerFor("c")

    await this.setAttribute(this.element, "data-controller", "d")

    this.assert.equal(d.connectCount, 1)
    this.assert.equal(d.disconnectCount, 0)
    this.assert.equal(c.disconnectCount, 1)
  }

  async "test reordering identifiers does not reconnect their controllers"() {
    await this.setAttribute(this.element, "data-controller", "c d")
    await this.setAttribute(this.element, "data-controller", "d c")

    for (const identifier of this.identifiers) {
      const controller = this.controllerFor(identifier)
      this.assert.equal(controller.connectCount, 1)
      this.assert.equal(controller.disconnectCount, 0)
    }
  }

  async "test removing a repeated identifier keeps its controller connected"() {
    await this.setAttribute(this.element, "data-controller", "d d")
    await this.setAttribute(this.element, "data-controller", "d")

    const d = this.controllerFor("d")
    this.assert.equal(d.connectCount, 1)
    this.assert.equal(d.disconnectCount, 0)
  }

  async "test removing the last identifier disconnects its controller"() {
    await this.setAttribute(this.element, "data-controller", "d d")
    const d = this.controllerFor("d")

    await this.setAttribute(this.element, "data-controller", "")

    this.assert.equal(d.disconnectCount, 1)
  }

  get element() {
    return this.findElement("[data-controller]")
  }

  controllerFor(identifier: string): LogController {
    const controller = this.application.getControllerForElementAndIdentifier(this.element, identifier)
    if (!controller) throw new Error(`no "${identifier}" controller connected`)
    return controller as LogController
  }
}
