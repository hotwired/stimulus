import type { Context } from "../../../core/context"
import { Controller } from "../../../core/controller"
import { ChangeTestCase } from "../../cases/change_test_case"
import { ChangeController } from "../../controllers/change_controller"

export default class ChangeTests extends ChangeTestCase {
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

  async "test each target name receives one ordered batch for all its changed targets"() {
    const otherMutations: MutationRecord[][] = []
    this.application.register(
      this.identifiers[0],
      class extends ChangeController {
        otherTargetChanged(records: MutationRecord[]) {
          otherMutations.push(records)
        }
      }
    )
    const [first, second, other] = this.findElements("#item1", "#item2", "#other1")
    const third = document.createElement("div")
    third.setAttribute(`data-${this.identifier}-target`, "item")
    await this.appendChild("#root", third)

    first.setAttribute("data-first", "")
    other.setAttribute("data-other-first", "")
    second.setAttribute("data-second", "")
    third.setAttribute("data-third", "")
    other.setAttribute("data-other-last", "")
    first.setAttribute("data-last", "")
    await this.nextFrame

    const changesByBatch = (batches: MutationRecord[][]) =>
      batches.map((records) => records.map(({ target, attributeName }) => [target, attributeName]))
    this.assert.deepEqual(changesByBatch(this.controller.itemMutations), [
      [
        [first, "data-first"],
        [second, "data-second"],
        [third, "data-third"],
        [first, "data-last"],
      ],
    ])
    this.assert.deepEqual(changesByBatch(otherMutations), [
      [
        [other, "data-other-first"],
        [other, "data-other-last"],
      ],
    ])
  }

  async "test target changes include a mutation on a descendant of the target"() {
    const descendant = document.createElement("span")
    await this.appendChild("#item2", descendant)
    const { itemMutations } = this.controller
    itemMutations.length = 0

    await this.setAttribute(descendant, "title", "changed")

    this.assert.strictEqual(itemMutations.length, 1)
    this.assert.strictEqual(itemMutations[0].length, 1)
    const [mutation] = itemMutations[0]
    this.assert.strictEqual(mutation.type, "attributes")
    this.assert.strictEqual(mutation.attributeName, "title")
    this.assert.strictEqual(mutation.target, descendant)
  }

  async "test a target change batch includes every write to the target attribute in order"() {
    const item = this.findElement("#item1")
    const attribute = `data-${this.identifier}-target`

    item.setAttribute(attribute, "item other")
    item.setAttribute("title", "changed")
    item.setAttribute(attribute, "other item")
    item.setAttribute(attribute, "item")
    await this.nextFrame

    const { itemMutations } = this.controller
    this.assert.strictEqual(itemMutations.length, 1)
    this.assert.deepEqual(
      itemMutations[0].map(({ attributeName }) => attributeName),
      [attribute, "title", attribute, attribute]
    )
  }

  async "test target changes ignore mutations outside observed targets"() {
    await this.setAttribute("#other1", "title", "changed")
    await this.setAttribute("#root", "title", "changed")

    this.assert.equal(this.controller.itemMutations.length, 0)
  }

  async "test removed descendants keep mutations recorded before native delivery"() {
    const item = this.findElement("#item1")
    const descendant = document.createElement("span")
    await this.appendChild(item, descendant)
    const { elementMutations, itemMutations } = this.controller
    elementMutations.length = 0
    itemMutations.length = 0

    descendant.remove()
    descendant.setAttribute("title", "changed before delivery")
    this.assert.deepEqual(elementMutations, [])
    this.assert.deepEqual(itemMutations, [])
    await this.nextFrame

    for (const batches of [elementMutations, itemMutations]) {
      this.assert.strictEqual(batches.length, 1)
      const [removal, attribute] = batches[0]
      this.assert.strictEqual(batches[0].length, 2)
      this.assert.strictEqual(removal.type, "childList")
      this.assert.strictEqual(removal.removedNodes[0], descendant)
      this.assert.strictEqual(attribute.attributeName, "title")
      this.assert.strictEqual(attribute.target, descendant)
    }
  }

  async "test overlapping targets of the same name report an attribute change once"() {
    const item = document.createElement("span")
    item.setAttribute(`data-${this.identifier}-target`, "item")
    await this.appendChild("#item1", item)
    this.controller.itemMutations.length = 0

    await this.setAttribute(item, "title", "changed")

    const { itemMutations } = this.controller
    this.assert.strictEqual(itemMutations.length, 1)
    this.assert.strictEqual(itemMutations[0].length, 1)
    this.assert.strictEqual(itemMutations[0][0].target, item)
  }

  async "test discovering a change callback does not read a getter"() {
    let reads = 0
    let connected = false
    const errors: Error[] = []
    this.application.handleError = (error) => errors.push(error)
    this.application.register(
      this.identifiers[0],
      class extends ChangeController {
        get otherTargetChanged() {
          reads++
          throw new Error("reading a target change callback getter")
        }

        connect() {
          connected = true
        }
      }
    )

    await this.setAttribute("#other1", "title", "ignored by the target observer")
    await this.setAttribute("#item1", "title", "reported by the target observer")

    this.assert.strictEqual(reads, 0)
    this.assert.deepEqual(errors, [])
    this.assert.ok(connected)
    this.assert.strictEqual(this.controller.itemMutations.length, 1)
  }

  async "test a controller connects when its properties cannot be inspected"() {
    let connected = false
    const errors: Error[] = []
    this.application.handleError = (error) => errors.push(error)
    this.application.register(
      "proxy",
      class extends Controller {
        constructor(context: Context) {
          super(context)
          const controller: this = new Proxy(this, {
            ownKeys() {
              throw new Error("cannot enumerate controller properties")
            },
            getPrototypeOf() {
              return controller
            },
          })
          return controller
        }

        connect() {
          connected = true
        }

        elementChanged() {}
      }
    )

    await this.renderFixture('<div data-controller="proxy"></div>')

    this.assert.ok(connected)
    this.assert.deepEqual(errors, [])
  }

  async "test unloading during change callback discovery stops controller connection"() {
    const { application } = this
    const activity: string[] = []
    application.register(
      "proxy",
      class extends Controller {
        constructor(context: Context) {
          super(context)
          return new Proxy(this, {
            has(controller, property) {
              if (property === "elementChanged") application.unload("proxy")
              return Reflect.has(controller, property)
            },
          })
        }

        connect() {
          activity.push("connected")
        }

        disconnect() {
          activity.push("disconnected")
        }

        elementChanged() {
          activity.push("element changed")
        }
      }
    )

    await this.renderFixture('<div id="root" data-controller="proxy"></div>')
    await this.setAttribute("#root", "title", "changed after unloading")

    this.assert.deepEqual(application.controllers, [])
    this.assert.deepEqual(activity, ["disconnected"])
  }
}
