import { TestApplication } from "../../cases/application_test_case"
import { LogControllerTestCase } from "../../cases/log_controller_test_case"
import type { Schema } from "../../../core/schema"
import { defaultSchema } from "../../../core/schema"
import type { Application } from "../../../core/application"

const customSchema = { ...defaultSchema, keyMappings: { ...defaultSchema.keyMappings, a: "a", b: "b", ya: "я" } }

export default class ActionKeyboardFilterTests extends LogControllerTestCase {
  schema: Schema = customSchema
  application: Application = new TestApplication(this.fixtureElement, this.schema)

  identifier = ["a"]
  fixtureHTML = `
    <div data-controller="a" data-action="keydown.esc@document->a#log">
      <button id="button1" data-action="keydown.enter->a#log keydown.space->a#log2 keydown->a#log3"></button>
      <button id="button2" data-action="keydown.tab->a#log   keydown.esc->a#log2   keydown->a#log3"></button>
      <button id="button3" data-action="keydown.up->a#log    keydown.down->a#log2  keydown->a#log3"></button>
      <button id="button4" data-action="keydown.left->a#log  keydown.right->a#log2 keydown->a#log3"></button>
      <button id="button5" data-action="keydown.home->a#log  keydown.end->a#log2   keydown->a#log3"></button>
      <button id="button6" data-action="keyup.end->a#log     keyup->a#log3"></button>
      <button id="button7"></button>
      <button id="button8" data-action="keydown.a->a#log keydown.b->a#log2"></button>
      <button id="button9" data-action="keydown.shift+a->a#log keydown.a->a#log2 keydown.ctrl+shift+a->a#log3">
      <button id="button10" data-action="jquery.custom.event->a#log jquery.a->a#log2">
      <button id="button11" data-action="keypress.enter->a#log keypress->a#log3"></button>
      <button id="layout-j" data-action="keydown.j->a#log"></button>
    </div>
  `

  async "test ignore event handlers associated with modifiers other than Enter"() {
    const button = this.findElement("#button1")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "Enter" })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than Space"() {
    const button = this.findElement("#button1")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: " " })
    this.assertActions(
      { name: "log2", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than Tab"() {
    const button = this.findElement("#button2")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "Tab" })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than Escape"() {
    const button = this.findElement("#button2")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "Escape" })
    this.assertActions(
      { name: "log2", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than ArrowUp"() {
    const button = this.findElement("#button3")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "ArrowUp" })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than ArrowDown"() {
    const button = this.findElement("#button3")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "ArrowDown" })
    this.assertActions(
      { name: "log2", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than ArrowLeft"() {
    const button = this.findElement("#button4")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "ArrowLeft" })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than ArrowRight"() {
    const button = this.findElement("#button4")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "ArrowRight" })
    this.assertActions(
      { name: "log2", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than Home"() {
    const button = this.findElement("#button5")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "Home" })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test ignore event handlers associated with modifiers other than End"() {
    const button = this.findElement("#button5")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "End" })
    this.assertActions(
      { name: "log2", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test keyup"() {
    const button = this.findElement("#button6")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keyup", { key: "End" })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keyup", currentTarget: button },
      { name: "log3", identifier: "a", eventType: "keyup", currentTarget: button }
    )
  }

  async "test global event"() {
    const button = this.findElement("#button7")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "Escape", bubbles: true })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: document })
  }

  async "test custom keymapping: a"() {
    const button = this.findElement("#button8")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "a" })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test custom keymapping: b"() {
    const button = this.findElement("#button8")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "b" })
    this.assertActions({ name: "log2", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test custom keymapping: unknown c"() {
    const button = this.findElement("#button8")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "c" })
    this.assertActions()
  }

  async "test ignore event handlers associated with modifiers other than shift+a"() {
    const button = this.findElement("#button9")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "A", shiftKey: true })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test ignore event handlers associated with modifiers other than a"() {
    const button = this.findElement("#button9")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "a" })
    this.assertActions({ name: "log2", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test ignore event handlers associated with modifiers other than ctrol+shift+a"() {
    const button = this.findElement("#button9")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "A", ctrlKey: true, shiftKey: true })
    this.assertActions({ name: "log3", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test ignore filter syntax when not a keyboard event"() {
    const button = this.findElement("#button10")
    await this.nextFrame
    await this.triggerEvent(button, "jquery.custom.event")
    this.assertActions({ name: "log", identifier: "a", eventType: "jquery.custom.event", currentTarget: button })
  }

  async "test ignore filter syntax when not a keyboard event (case2)"() {
    const button = this.findElement("#button10")
    await this.nextFrame
    await this.triggerEvent(button, "jquery.a")
    this.assertActions({ name: "log2", identifier: "a", eventType: "jquery.a", currentTarget: button })
  }

  async "test modifier filters apply to KeyboardEvents with a custom type"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "ctrl+shortcut->a#log")

    await this.triggerKeyboardEvent(button, "shortcut", { ctrlKey: false })
    this.assertNoActions()

    await this.triggerKeyboardEvent(button, "shortcut", { ctrlKey: true })
    this.assertActions({ name: "log", identifier: "a", eventType: "shortcut", currentTarget: button })
  }

  async "test ignore non-keyboard keydown events in actions with a key filter"() {
    const button = this.findElement("#button1")
    await this.nextFrame
    await this.triggerEvent(button, "keydown")
    this.assertActions({ name: "log3", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test ignore non-keyboard keyup events in actions with a key filter"() {
    const button = this.findElement("#button6")
    await this.nextFrame
    await this.triggerEvent(button, "keyup")
    this.assertActions({ name: "log3", identifier: "a", eventType: "keyup", currentTarget: button })
  }

  async "test ignore non-keyboard keypress events in actions with a key filter"() {
    const button = this.findElement("#button11")
    await this.nextFrame
    await this.triggerEvent(button, "keypress")
    this.assertActions({ name: "log3", identifier: "a", eventType: "keypress", currentTarget: button })
  }

  // Cyrillic (Bulgarian, phonetic layout)
  async "test plain j key filter falls back to code for cyrillic key"() {
    const button = this.findElement("#layout-j")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "й", code: "KeyJ" })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  // Greek
  async "test plain j key filter falls back to code for greek key"() {
    const button = this.findElement("#layout-j")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "ξ", code: "KeyJ" })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  // Hebrew
  async "test plain j key filter falls back to code for hebrew key"() {
    const button = this.findElement("#layout-j")
    await this.nextFrame
    await this.triggerKeyboardEvent(button, "keydown", { key: "ח", code: "KeyJ" })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test Russian layout shortcuts respect modifier filters"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "keydown.k->a#log keydown.ctrl+k->a#log2")

    await this.triggerKeyboardEvent(button, "keydown", { key: "л", code: "KeyK" })
    await this.triggerKeyboardEvent(button, "keydown", { key: "л", code: "KeyK", ctrlKey: true })
    this.assertActions(
      { name: "log", identifier: "a", eventType: "keydown", currentTarget: button },
      { name: "log2", identifier: "a", eventType: "keydown", currentTarget: button }
    )
  }

  async "test Latin layouts match the typed letter regardless of its physical key"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "keydown.a->a#log keydown.q->a#log2")

    await this.triggerKeyboardEvent(button, "keydown", { key: "a", code: "KeyQ" })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test Latin accented keys and letters on digit positions do not fall back"() {
    const button = this.findElement("#button7")
    await this.setAttribute(
      button,
      "data-action",
      "keydown.e->a#log keydown.i->a#log keydown.2->a#log keydown.4->a#log"
    )

    for (const [key, code] of [
      ["é", "Digit2"],
      ["ě", "Digit2"],
      ["é", "KeyE"],
      ["ı", "KeyI"],
      ["ภ", "Digit4"],
    ]) {
      await this.triggerKeyboardEvent(button, "keydown", { key, code })
    }
    this.assertNoActions()
  }

  async "test digit filters match the reported character"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "keydown.1->a#log keydown.2->a#log2")

    await this.triggerKeyboardEvent(button, "keydown", { key: "2", code: "Digit1" })
    await this.triggerKeyboardEvent(button, "keydown", { key: "۲", code: "Numpad2" })
    this.assertActions({ name: "log2", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test Alt and AltGraph do not trigger the fallback"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "keydown.alt+p->a#log keydown.alt+k->a#log keydown.k->a#log")

    await this.triggerKeyboardEvent(button, "keydown", { key: "π", code: "KeyP", altKey: true })
    await this.triggerKeyboardEvent(button, "keydown", { key: "л", code: "KeyK", altKey: true })
    await this.triggerKeyboardEvent(button, "keydown", { key: "л", code: "KeyK", modifierAltGraph: true })
    this.assertNoActions()

    await this.triggerKeyboardEvent(button, "keydown", { key: "k", code: "KeyK", altKey: true })
    this.assertActions({ name: "log", identifier: "a", eventType: "keydown", currentTarget: button })
  }

  async "test composition and multi-character keys do not trigger the fallback"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "keydown.k->a#log")

    await this.triggerKeyboardEvent(button, "keydown", { key: "л", code: "KeyK", isComposing: true })
    await this.triggerKeyboardEvent(button, "keydown", { key: "л\u0301", code: "KeyK" })
    await this.triggerKeyboardEvent(button, "keydown", { key: "Dead", code: "KeyK" })

    const legacyComposition = new KeyboardEvent("keydown", { key: "л", code: "KeyK" })
    Object.defineProperty(legacyComposition, "keyCode", { value: 229 })
    button.dispatchEvent(legacyComposition)
    this.assertNoActions()
  }

  async "test custom key mappings take precedence over the fallback"() {
    const button = this.findElement("#button7")
    await this.setAttribute(button, "data-action", "keydown.z->a#log keydown.ya->a#log2")

    await this.triggerKeyboardEvent(button, "keydown", { key: "я", code: "KeyZ" })
    this.assertActions({ name: "log2", identifier: "a", eventType: "keydown", currentTarget: button })
  }
}
