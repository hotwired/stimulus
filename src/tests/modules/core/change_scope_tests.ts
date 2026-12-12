import { Controller } from "../../../core/controller"
import { ChangeTestCase } from "../../cases/change_test_case"
import { ChangeController } from "../../controllers/change_controller"

class NestedScopeChangeController extends ChangeController {
  initialize() {
    this.markNestedTargets("data-inner-initialize")
  }

  connect() {
    this.markNestedTargets("data-inner-connect")
  }

  disconnect() {
    this.markNestedTargets("data-inner-disconnect")
  }

  private markNestedTargets(attributeName: string) {
    if (this.element.id === "nested") {
      this.element.querySelectorAll("#item, #dropped").forEach((item) => item.setAttribute(attributeName, ""))
    }
  }
}

export default class ChangeScopeTests extends ChangeTestCase {
  async "test repeated subtree moves preserve queued target changes"() {
    const root = this.findElement("#root")
    const item = this.findElement("#item1")
    const wrapper = document.createElement("div")
    wrapper.appendChild(item)
    await this.appendChild(root, wrapper)

    item.setAttribute("data-before-move", "")
    wrapper.remove()
    root.appendChild(wrapper)
    item.setAttribute("data-after-move", "")
    wrapper.remove()
    await this.nextFrame

    await this.setAttribute(item, "data-while-detached", "")
    await this.appendChild(root, wrapper)
    await this.setAttribute(item, "data-after-reinsertion", "")

    this.assert.deepEqual(this.changedAttributes(this.controller.itemMutations), [
      "data-before-move",
      "data-after-move",
      "data-after-reinsertion",
    ])
  }

  async "test target changes follow nested scopes when many targets are observed"() {
    const [identifier] = this.identifiers
    const targetAttribute = `data-${identifier}-target`
    this.application.register(identifier, NestedScopeChangeController)
    await this.renderFixture(`
      <div data-controller="${identifier}">
        ${`<span ${targetAttribute}="item"></span>`.repeat(8)}
        <div id="middle">
          <div id="nested">
            <div id="item" ${targetAttribute}="item"></div>
            <div id="dropped" ${targetAttribute}="item"></div>
          </div>
        </div>
      </div>
    `)
    const outer = this.controller
    const middle = this.findElement("#middle")
    const nestedElement = this.findElement("#nested")
    const item = this.findElement("#item")
    const dropped = this.findElement("#dropped")

    item.setAttribute("data-outer-before", "")
    dropped.removeAttribute(targetAttribute)
    nestedElement.setAttribute("data-controller", identifier)
    await this.setAttribute(middle, "data-controller", identifier)

    const inner = this.controllers.find(({ element }) => element === nestedElement)!
    this.assert.ok(inner)
    this.assert.deepEqual(this.changedAttributes(outer.itemMutations), ["data-outer-before", targetAttribute])
    this.assert.deepEqual(this.changedAttributes(inner.itemMutations), ["data-inner-connect"])

    await this.setAttribute(item, "data-inner-change", "")

    this.assert.deepEqual(this.changedAttributes(outer.itemMutations), ["data-outer-before", targetAttribute])
    this.assert.deepEqual(this.changedAttributes(inner.itemMutations), ["data-inner-connect", "data-inner-change"])

    nestedElement.removeAttribute("data-controller")
    await this.removeAttribute(middle, "data-controller")
    outer.itemMutations.length = 0
    await this.setAttribute(item, "data-outer-resumed", "")

    this.assert.deepEqual(this.changedAttributes(outer.itemMutations), ["data-outer-resumed"])
    this.assert.deepEqual(this.changedAttributes(inner.itemMutations), ["data-inner-connect", "data-inner-change"])
  }

  async "test target changes follow a nested controller added and moved in the same turn"() {
    const [identifier] = this.identifiers
    const targetAttribute = `data-${identifier}-target`
    const changes: [string, string, string | null][] = []
    this.application.register(
      identifier,
      class extends Controller {
        static targets = ["item"]
        itemTargetChanged?: (records: MutationRecord[]) => void

        initialize() {
          if (this.element.id !== "destination") {
            this.itemTargetChanged = (records) => {
              for (const { attributeName, target } of records) {
                changes.push([this.element.id, (target as Element).id, attributeName])
              }
            }
          }
          this.markInnerTargets("data-inner-initialize")
        }

        connect() {
          this.markInnerTargets("data-inner-connect")
        }

        itemTargetConnected(target: Element) {
          if (this.element.id === "destination") target.setAttribute("data-destination-connected", "")
        }

        private markInnerTargets(attributeName: string) {
          if (this.element.id === "inner") {
            this.element.querySelectorAll("#item, #dropped").forEach((item) => item.setAttribute(attributeName, ""))
          }
        }
      }
    )
    await this.renderFixture(`
      <div id="outer" data-controller="${identifier}">
        <div id="inner">
          <div id="item" ${targetAttribute}="item"></div>
          <div id="dropped" ${targetAttribute}="item"></div>
        </div>
      </div>
      <div id="destination" data-controller="${identifier}"></div>
    `)
    const item = this.findElement("#item")
    const inner = this.findElement("#inner")

    item.setAttribute("data-outer-before", "")
    this.findElement("#dropped").removeAttribute(targetAttribute)
    inner.setAttribute("data-controller", identifier)
    await this.appendChild("#destination", inner)

    this.assert.deepEqual(
      changes.filter(([owner]) => owner !== "inner"),
      [
        ["outer", "item", "data-outer-before"],
        ["outer", "dropped", targetAttribute],
      ]
    )
    this.assert.deepEqual(
      changes.filter(([owner]) => owner === "inner"),
      [["inner", "item", "data-inner-connect"]]
    )

    changes.length = 0
    await this.setAttribute(item, "data-later", "")

    this.assert.deepEqual(changes, [["inner", "item", "data-later"]])

    changes.length = 0
    this.findElement("#destination").setAttribute("data-before-move", "")
    item.setAttribute("data-inner-before-move", "")
    await this.appendChild("#destination", item)

    this.assert.ok(item.hasAttribute("data-destination-connected"))
    this.assert.deepEqual(changes, [["inner", "item", "data-inner-before-move"]])
  }

  async "test target changes follow an outlet connected before its target arrives"() {
    const { application } = this
    const targetAttribute = "data-row-target"
    class HostController extends Controller {
      static outlets = ["row"]
      declare rowOutlet: ChangeController
    }

    application.register("row", ChangeController)
    application.register("host", HostController)
    await this.renderFixture(`
      <div data-controller="row">
        <span id="item" ${targetAttribute}="item"></span>
      </div>
      <div id="outlet"></div>
      <div id="host" data-controller="host" data-host-row-outlet="#outlet"></div>
      <div id="writer"></div>
    `)
    const formerOwner = this.controller
    const item = this.findElement("#item")
    const outlet = this.findElement("#outlet")
    const host = application.getControllerForElementAndIdentifier(this.findElement("#host"), "host") as HostController
    application.register(
      "writer",
      class extends Controller {
        connect() {
          item.setAttribute("data-during-writer-connect", "")
        }
      }
    )

    item.setAttribute("data-before-move", "")
    item.removeAttribute(targetAttribute)
    outlet.setAttribute("data-controller", "row")
    const nextOwner = host.rowOutlet
    this.assert.strictEqual(nextOwner.element, outlet)
    outlet.appendChild(item)
    await this.setAttribute("#writer", "data-controller", "writer")
    this.assert.ok(item.hasAttribute("data-during-writer-connect"))

    await this.setAttribute(item, targetAttribute, "item")
    await this.setAttribute(item, "data-after-reconnection", "")

    this.assert.deepEqual(this.changedAttributes(formerOwner.itemMutations), ["data-before-move", targetAttribute])
    this.assert.deepEqual(this.changedAttributes(nextOwner.itemMutations), ["data-after-reconnection"])
  }

  async "test an unrelated controller can reinsert a target without losing its changes"() {
    const [identifier] = this.identifiers
    const root = this.findElement("#root")
    const item = this.findElement("#item1")
    const descendant = document.createElement("span")
    const unrelated = document.createElement("div")
    this.application.register(
      identifier,
      class extends ChangeController {
        connect() {
          if (this.element === unrelated) {
            root.appendChild(item)
            descendant.setAttribute("data-reattached", "")
          }
        }
      }
    )
    await this.appendChild(item, descendant)
    await this.appendChild(this.fixtureElement, unrelated)
    const { itemMutations } = this.controller
    itemMutations.length = 0
    item.setAttribute("data-before", "")
    item.remove()
    await this.setAttribute(unrelated, "data-controller", identifier)

    this.assert.deepEqual(this.changedAttributes(itemMutations), ["data-before", "data-reattached"])

    await this.setAttribute(descendant, "data-later", "")

    this.assert.deepEqual(this.changedAttributes(itemMutations), ["data-before", "data-reattached", "data-later"])
  }

  async "test a target keeps its observation after duplicate token removal and a paused move"() {
    const item = this.findElement("#item1")
    const attribute = `data-${this.identifier}-target`
    const removeTrigger = document.createElement("div")
    const reinsertTrigger = document.createElement("div")
    for (const trigger of [removeTrigger, reinsertTrigger]) trigger.setAttribute(attribute, "other")
    this.application.register(
      this.identifiers[0],
      class extends ChangeController {
        otherTargetConnected(element: Element) {
          if (element === removeTrigger) item.remove()
          if (element === reinsertTrigger) this.element.appendChild(item)
        }
      }
    )

    await this.setAttribute(item, attribute, "item item")
    await this.setAttribute(item, attribute, "item")
    const { itemMutations } = this.controller
    itemMutations.length = 0

    await this.setAttribute(item, "title", "changed")
    this.assert.strictEqual(itemMutations[0][0].attributeName, "title")
    itemMutations.length = 0

    await this.appendChild("#root", removeTrigger)
    this.assert.notOk(item.isConnected)
    await this.setAttribute(item, "title", "changed while detached")
    this.assert.deepEqual(itemMutations, [])

    await this.appendChild("#root", reinsertTrigger)
    this.assert.ok(item.isConnected)
    await this.setAttribute(item, "title", "changed after reinsertion")
    this.assert.strictEqual(itemMutations.length, 1)
    this.assert.strictEqual(itemMutations[0][0].target, item)
    this.assert.strictEqual(itemMutations[0][0].attributeName, "title")
  }

  async "test a paused target resumes after another target is replaced"() {
    const detachTrigger = document.createElement("span")
    const reinsertTrigger = document.createElement("span")
    for (const trigger of [detachTrigger, reinsertTrigger]) trigger.setAttribute("data-row-target", "other")
    this.application.register(
      "row",
      class extends ChangeController {
        otherTargetConnected(element: Element) {
          if (element === detachTrigger) nested.remove()
          if (element === reinsertTrigger) this.element.appendChild(item)
        }
      }
    )
    // Fill the index before connecting a nested scope large enough to enable reuse.
    await this.renderFixture(`
      <div id="root" data-controller="row">
        <div id="nested">
          <span id="item" data-row-target="item"></span>
          ${"<span></span>".repeat(8)}
        </div>
        <span id="retired" data-row-target="item"></span>
        ${'<span data-row-target="item"></span>'.repeat(6)}
      </div>
    `)
    const outer = this.controller
    const nested = this.findElement("#nested")
    const item = this.findElement("#item")
    const retired = this.findElement("#retired")

    await this.setAttribute(nested, "data-controller", "row")
    const inner = this.controllers.find(({ element }) => element === nested)!
    await this.setAttribute(item, "data-inner-change", "")
    this.assert.deepEqual(this.changedAttributes(inner.itemMutations), ["data-inner-change"])

    await this.appendChild("#root", detachTrigger)
    await this.remove(retired)
    const replacement = document.createElement("span")
    replacement.setAttribute("data-row-target", "item")
    await this.appendChild("#root", replacement)

    await this.appendChild("#root", reinsertTrigger)
    await this.setAttribute(item, "data-outer-change", "")
    this.assert.notOk(retired.isConnected)
    this.assert.deepEqual(this.changedAttributes(outer.itemMutations), ["data-outer-change"])
  }

  private changedAttributes(batches: MutationRecord[][]) {
    return batches.reduce<(string | null)[]>(
      (names, records) => names.concat(records.map(({ attributeName }) => attributeName)),
      []
    )
  }
}
