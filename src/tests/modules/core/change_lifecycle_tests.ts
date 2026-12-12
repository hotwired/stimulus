import { Controller } from "../../../core/controller"
import { defaultSchema } from "../../../core/schema"
import { ChangeTestCase } from "../../cases/change_test_case"
import { ChangeController } from "../../controllers/change_controller"

class TargetOnlyChangeController extends Controller {
  static targets = ["item"]

  records: MutationRecord[] = []

  itemTargetConnected(element: Element) {
    element.setAttribute("data-from-connected", "")
    if (element.id === "remove-on-connect") element.remove()
  }

  itemTargetChanged(records: MutationRecord[]) {
    this.records.push(...records)
  }
}

export default class ChangeLifecycleTests extends ChangeTestCase {
  schema = { ...defaultSchema }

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

  async "test a target callback defined by connect is available for a later target"() {
    const changes: MutationRecord[] = []
    this.application.register(
      "target-only",
      class extends Controller {
        itemTargetChanged?: (records: MutationRecord[]) => void

        connect() {
          this.itemTargetChanged = (records) => changes.push(...records)
        }
      }
    )
    await this.renderFixture('<div id="root" data-controller="target-only"></div>')
    const item = document.createElement("div")
    item.setAttribute("data-target-only-target", "item")
    await this.appendChild("#root", item)

    await this.setAttribute(item, "title", "changed")

    this.assert.strictEqual(changes.length, 1)
    this.assert.strictEqual(changes[0].target, item)
    this.assert.strictEqual(changes[0].attributeName, "title")
  }

  async "test the target-only observer captures mutations made in a target connected callback"() {
    this.application.register("target-only", TargetOnlyChangeController)
    await this.renderFixture(`
      <div id="root" data-controller="target-only">
        <div id="initial" data-target-only-target="item"></div>
      </div>
    `)
    const [controller] = this.application.controllers as TargetOnlyChangeController[]
    const initial = this.findElement("#initial")
    const added = document.createElement("div")
    added.setAttribute("data-target-only-target", "item")
    await this.appendChild("#root", added)

    this.assert.strictEqual(controller.records.length, 2)
    this.assert.strictEqual(controller.records[0].target, initial)
    this.assert.strictEqual(controller.records[1].target, added)
    this.assert.deepEqual(
      controller.records.map(({ attributeName }) => attributeName),
      ["data-from-connected", "data-from-connected"]
    )
  }

  async "test a target added during a connected callback starts reporting when it connects"() {
    const added = document.createElement("div")
    added.setAttribute("data-target-only-target", "item")
    const activity: (string | null)[] = []
    this.application.register(
      "target-only",
      class extends TargetOnlyChangeController {
        itemTargetConnected(element: Element) {
          if (element.id === "trigger") {
            this.element.appendChild(added)
          } else {
            activity.push("connected")
            super.itemTargetConnected(element)
          }
        }

        itemTargetChanged(records: MutationRecord[]) {
          activity.push(...records.map(({ attributeName }) => attributeName))
        }
      }
    )
    await this.renderFixture('<div id="root" data-controller="target-only"></div>')
    const trigger = document.createElement("div")
    trigger.id = "trigger"
    trigger.setAttribute("data-target-only-target", "item")
    await this.appendChild("#root", trigger)
    this.assert.ok(added.isConnected)
    this.assert.deepEqual(activity, [])

    await this.setAttribute(added, "data-before-connected", "")
    this.assert.deepEqual(activity, ["connected", "data-from-connected"])

    await this.setAttribute(added, "title", "changed after connection")
    this.assert.deepEqual(activity, ["connected", "data-from-connected", "title"])
  }

  async "test a target reinserted during its disconnected callback waits for a new connection"() {
    const activity: (string | null)[] = []
    this.application.register(
      "target-only",
      class extends TargetOnlyChangeController {
        itemTargetConnected(element: Element) {
          activity.push("connected")
          super.itemTargetConnected(element)
        }

        itemTargetDisconnected(element: Element) {
          activity.push("disconnected")
          this.element.appendChild(element)
        }

        itemTargetChanged(records: MutationRecord[]) {
          activity.push(...records.map(({ attributeName }) => attributeName))
        }
      }
    )
    await this.renderFixture(`
      <div data-controller="target-only">
        <div id="item" data-target-only-target="item"></div>
      </div>
    `)
    const item = this.findElement("#item")
    this.assert.deepEqual(activity, ["connected", "data-from-connected"])
    activity.length = 0

    await this.remove(item)
    this.assert.ok(item.isConnected)
    this.assert.deepEqual(activity, ["disconnected"])

    await this.setAttribute(item, "data-before-reconnected", "")
    this.assert.deepEqual(activity, ["disconnected", "connected", "data-from-connected"])

    await this.setAttribute(item, "title", "changed after reconnection")
    this.assert.deepEqual(activity, ["disconnected", "connected", "data-from-connected", "title"])
  }

  async "test a target inserted by an initial value callback is observed before its connected callback"() {
    this.application.register(
      "target-only",
      class extends TargetOnlyChangeController {
        static values = { insert: Boolean }

        insertValueChanged(insert: boolean) {
          if (insert) {
            this.element.insertAdjacentHTML(
              "beforeend",
              `<div id="from-value" data-target-only-target="item"></div>
               <div id="remove-on-connect" data-target-only-target="item"></div>`
            )
          }
        }
      }
    )
    await this.renderFixture('<div data-controller="target-only" data-target-only-insert-value="true"></div>')

    const [controller] = this.application.controllers as TargetOnlyChangeController[]
    this.assert.deepEqual(
      controller.records.map(({ attributeName }) => attributeName),
      ["data-from-connected", "data-from-connected"]
    )
    const [kept, removed] = controller.records
    this.assert.strictEqual(kept.target, this.findElement("#from-value"))
    const removedItem = removed.target as Element
    this.assert.strictEqual(removedItem.id, "remove-on-connect")
    this.assert.notOk(removedItem.isConnected)

    await this.setAttribute(removedItem, "title", "changed after removal")

    this.assert.strictEqual(controller.records.length, 2)
  }

  async "test an initial value callback can remove a form control that shadows getAttribute"() {
    const activity: (string | null)[] = []
    const errors: Error[] = []
    this.application.handleError = (error) => errors.push(error)
    this.application.register(
      "target-only",
      class extends Controller {
        static targets = ["item"]
        static values = { ready: Boolean }

        readyValueChanged(ready: boolean) {
          if (ready) {
            activity.push("value")
            this.element.querySelector('input[name="getAttribute"]')?.remove()
          }
        }

        itemTargetConnected() {
          activity.push("target connected")
        }

        connect() {
          activity.push("connect")
        }

        itemTargetChanged(records: MutationRecord[]) {
          activity.push(...records.map(({ attributeName }) => attributeName))
        }
      }
    )

    await this.renderFixture(`
      <div data-controller="target-only" data-target-only-ready-value="true">
        <form id="item" data-target-only-target="item">
          <input name="getAttribute">
        </form>
      </div>
    `)
    await this.setAttribute("#item", "title", "changed after connection")

    this.assert.deepEqual(activity, ["value", "target connected", "connect", "title"])
    this.assert.deepEqual(errors, [])
  }

  async "test a target removed in its connected callback stops reporting until reinserted"() {
    this.application.register("target-only", TargetOnlyChangeController)
    await this.renderFixture(`<div id="root" data-controller="target-only"></div>`)
    const [controller] = this.application.controllers as TargetOnlyChangeController[]
    const item = document.createElement("div")
    item.id = "remove-on-connect"
    item.setAttribute("data-target-only-target", "item")

    await this.appendChild("#root", item)

    this.assert.notOk(item.isConnected)
    this.assert.strictEqual(controller.records.length, 1)
    this.assert.strictEqual(controller.records[0].attributeName, "data-from-connected")
    this.assert.strictEqual(controller.records[0].target, item)

    await this.setAttribute(item, "title", "changed after removal")

    this.assert.strictEqual(controller.records.length, 1)

    item.id = "reinserted"
    await this.appendChild("#root", item)
    await this.setAttribute(item, "title", "changed after reinsertion")

    const record = controller.records[controller.records.length - 1]
    this.assert.strictEqual(record.attributeName, "title")
    this.assert.strictEqual(record.target, item)
  }

  async "test target removal preserves queued records without invoking callbacks synchronously"() {
    const [removed, remaining] = this.findElements("#item1", "#item2")
    const received: MutationRecord[] = []
    let disconnecting = false
    let notifiedWhileDisconnecting = false
    this.application.register(
      this.identifiers[0],
      class extends ChangeController {
        itemTargetDisconnected(element: Element) {
          if (element === removed) {
            disconnecting = true
            remaining.setAttribute("data-remaining", "")
            removed.setAttribute("data-after-disconnect", "")
            disconnecting = false
          }
        }

        itemTargetChanged(records: MutationRecord[]) {
          if (disconnecting) notifiedWhileDisconnecting = true
          received.push(...records)
        }
      }
    )

    removed.remove()
    removed.setAttribute("data-removed", "")
    this.assert.deepEqual(received, [])
    await this.nextFrame

    this.assert.notOk(notifiedWhileDisconnecting)
    this.assert.deepEqual(
      received.map(({ attributeName }) => attributeName),
      ["data-removed", "data-remaining"]
    )
  }

  async "test a form stops reporting target changes when a control shadows getAttribute"() {
    const errors: Error[] = []
    this.application.handleError = (error) => errors.push(error)
    const attribute = `data-${this.identifier}-target`
    const form = document.createElement("form")
    form.setAttribute(attribute, "item")
    await this.appendChild("#root", form)

    const input = document.createElement("input")
    input.name = "getAttribute"
    await this.appendChild<Element>(form, input)
    this.assert.strictEqual<unknown>(form.getAttribute, input)
    this.assert.strictEqual(this.controller.itemMutations[0][0].addedNodes[0], input)

    await this.setAttribute(form, attribute, "other")
    this.assert.ok(form.isConnected)
    this.controller.itemMutations.length = 0
    await this.setAttribute(form, "title", "changed after target removal")

    this.assert.deepEqual(this.controller.itemMutations, [])
    this.assert.deepEqual(errors, [])
  }

  async "test unloading a controller cancels queued element and target changes"() {
    const { controller } = this
    this.findElement("#root").setAttribute("title", "root changed")
    this.findElement("#item1").setAttribute("title", "target changed")

    this.application.unload(this.identifiers[0])
    await this.nextFrame

    this.assert.deepEqual(controller.elementMutations, [])
    this.assert.deepEqual(controller.itemMutations, [])
  }

  async "test a schema getter can unload a controller while checking target membership"() {
    const { application, controller, schema } = this
    const [identifier] = this.identifiers
    const { controllerAttribute } = schema
    let unloadOnLookup = true
    Object.defineProperty(schema, "controllerAttribute", {
      get() {
        if (unloadOnLookup) {
          unloadOnLookup = false
          application.unload(identifier)
        }
        return controllerAttribute
      },
    })

    const errors: string[] = []
    const onError = (event: ErrorEvent) => {
      errors.push(event.message)
      event.preventDefault()
    }
    window.addEventListener("error", onError)
    try {
      // Changing whitespace preserves the tokens and still refreshes change observation.
      await this.setAttribute("#item1", schema.targetAttributeForScope(identifier), " item ")
      await this.setAttribute("#item1", "title", "changed after unloading")

      this.assert.deepEqual(application.controllers, [])
      this.assert.deepEqual(controller.itemMutations, [])
      this.assert.deepEqual(errors, [])
    } finally {
      window.removeEventListener("error", onError)
    }
  }

  async "test unloading during change observation setup leaves the target unobserved"() {
    const { application, schema } = this
    const [identifier] = this.identifiers
    await this.renderFixture(`<div id="root" data-controller="${identifier}"></div>`)
    let targetConnected = false
    application.register(
      identifier,
      class extends ChangeController {
        itemTargetConnected() {
          targetConnected = true
        }
      }
    )
    const { controller } = this
    const attributeName = schema.targetAttributeForScope(identifier)
    const targetAttributeForScope = schema.targetAttributeForScope
    schema.targetAttributeForScope = () => {
      schema.targetAttributeForScope = targetAttributeForScope
      application.unload(identifier)
      return attributeName
    }

    const item = document.createElement("div")
    item.setAttribute(attributeName, "item")
    await this.appendChild("#root", item)
    await this.setAttribute(item, "title", "changed after unloading")

    this.assert.deepEqual(application.controllers, [])
    this.assert.notOk(targetConnected)
    this.assert.deepEqual(controller.itemMutations, [])
  }
}
