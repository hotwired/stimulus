import { ControllerTestCase } from "../../cases/controller_test_case"
import { ChangeController } from "../../controllers/change_controller"

export default class ChangeTests extends ControllerTestCase(ChangeController) {
  fixtureHTML = `
    <div data-controller="${this.identifier}" id="root">
      <div data-${this.identifier}-target="item" id="item1"></div>
      <div data-${this.identifier}-target="item" id="item2"></div>
      <div data-${this.identifier}-target="other" id="other1"></div>
    </div>
  `

  async "test elementChanged receives MutationRecords when an attribute changes"() {
    await this.setAttribute("#root", "title", "changed")

    this.assert.equal(this.controller.elementMutations.length, 1)
    const [mutation] = this.controller.elementMutations[0]
    this.assert.ok(mutation instanceof MutationRecord)
    this.assert.equal(mutation.type, "attributes")
    this.assert.equal(mutation.attributeName, "title")
    this.assert.equal(mutation.target, this.findElement("#root"))
  }

  async "test elementChanged receives MutationRecords when children are added"() {
    await this.appendChild("#root", document.createElement("span"))

    this.assert.equal(this.controller.elementMutations.length, 1)
    this.assert.equal(this.controller.elementMutations[0][0].type, "childList")
  }

  async "test elementChanged receives MutationRecords when text changes"() {
    await this.appendChild("#root", document.createTextNode("before"))
    this.controller.elementMutations.length = 0

    const text = this.findElement("#root").lastChild as Text
    text.data = "after"
    await this.nextFrame

    this.assert.equal(this.controller.elementMutations.length, 1)
    this.assert.equal(this.controller.elementMutations[0][0].type, "characterData")
  }

  async "test targetChanged receives MutationRecords only for the changed target's name"() {
    await this.setAttribute("#item1", "title", "changed")

    this.assert.equal(this.controller.itemMutations.length, 1)
    const [mutation] = this.controller.itemMutations[0]
    this.assert.equal(mutation.type, "attributes")
    this.assert.equal(mutation.target, this.findElement("#item1"))
  }

  async "test targetChanged receives MutationRecords for target descendants"() {
    await this.appendChild("#item2", document.createElement("span"))

    this.assert.equal(this.controller.itemMutations.length, 1)
    this.assert.equal(this.controller.itemMutations[0][0].target, this.findElement("#item2"))
  }

  async "test targetChanged is not invoked for other targets or siblings"() {
    await this.setAttribute("#other1", "title", "changed")
    await this.setAttribute("#root", "title", "changed")

    this.assert.equal(this.controller.itemMutations.length, 0)
  }

  async "test targetChanged is invoked for targets connected after the controller"() {
    const item = document.createElement("div")
    item.setAttribute(`data-${this.identifier}-target`, "item")
    await this.appendChild("#root", item)
    this.controller.itemMutations.length = 0

    await this.setAttribute(item, "title", "changed")

    this.assert.equal(this.controller.itemMutations.length, 1)
  }

  async "test targetChanged is not invoked once a target is disconnected"() {
    const item = this.findElement("#item1")
    await this.remove(item)
    this.controller.itemMutations.length = 0

    await this.setAttribute(item, "title", "changed")

    this.assert.equal(this.controller.itemMutations.length, 0)
  }

  async "test callbacks are not invoked after the controller disconnects"() {
    const { controller } = this
    const root = this.findElement("#root")
    const item = this.findElement("#item1")
    await this.remove(root)
    controller.elementMutations.length = 0
    controller.itemMutations.length = 0

    await this.setAttribute(root, "title", "changed")
    await this.setAttribute(item, "title", "changed")

    this.assert.equal(controller.elementMutations.length, 0)
    this.assert.equal(controller.itemMutations.length, 0)
  }
}
