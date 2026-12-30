import { ApplicationTestCase } from "../../cases/application_test_case"
import { Controller } from "../../../core/controller"

class BaseChatController extends Controller {
  static outlets = ["userStatus"]

  log: string[] = []

  userStatusOutlet!: Controller
  userStatusOutlets!: Controller[]
  userStatusOutletElement!: Element
  userStatusOutletElements!: Element[]
  hasUserStatusOutlet!: boolean

  userStatusOutletConnected(_outlet: Controller, element: Element) {
    this.log.push(`connected:${element.id}`)
  }

  userStatusOutletDisconnected(_outlet: Controller, element: Element) {
    this.log.push(`disconnected:${element.id}`)
  }
}

class ChatController extends BaseChatController {
  static outlets = ["admin--user-status"]

  adminUserStatusOutletElements!: Element[]
}

export default class OutletCamelCaseDefinitionTests extends ApplicationTestCase {
  fixtureHTML = `
    <div id="chat" data-controller="chat" data-chat-user-status-outlet=".user" data-chat-admin--user-status-outlet=".admin"></div>
    <div id="user1" class="user" data-controller="user-status"></div>
    <div id="user2" class="user" data-controller="user-status"></div>
    <div id="admin1" class="admin" data-controller="admin--user-status"></div>
    <div id="legacy-chat" data-controller="chat" data-chat-userStatus-outlet=".legacy-user"></div>
    <div id="legacy-user1" class="legacy-user" data-controller="userStatus"></div>
    <div id="empty-chat" data-controller="chat"></div>
  `

  setupApplication() {
    this.application.register("chat", ChatController)
    this.application.register("user-status", Controller)
    this.application.register("userStatus", Controller)
    this.application.register("admin--user-status", Controller)
  }

  chat(id: string) {
    return this.application.getControllerForElementAndIdentifier(this.findElement(id), "chat") as ChatController
  }

  "test outlet properties for a kebab-case identifier"() {
    const chat = this.chat("#chat")
    const elements = [this.findElement("#user1"), this.findElement("#user2")]

    this.assert.equal(chat.hasUserStatusOutlet, true)
    this.assert.equal(chat.userStatusOutletElement, elements[0])
    this.assert.deepEqual(chat.userStatusOutletElements, elements)
    this.assert.equal(chat.userStatusOutlet.identifier, "user-status")
    this.assert.deepEqual(
      chat.userStatusOutlets.map((outlet) => outlet.element),
      elements
    )
  }

  "test outlet properties for a camelCase identifier"() {
    const chat = this.chat("#legacy-chat")
    const element = this.findElement("#legacy-user1")

    this.assert.equal(chat.hasUserStatusOutlet, true)
    this.assert.equal(chat.userStatusOutletElement, element)
    this.assert.equal(chat.userStatusOutlet.identifier, "userStatus")
    this.assert.deepEqual(chat.userStatusOutletElements, [element])
  }

  async "test a host with both outlet attributes"() {
    const chat = this.chat("#legacy-chat")
    await this.setAttribute("#legacy-chat", "data-chat-user-status-outlet", ".user")

    const ids = ["legacy-user1", "user1", "user2"]
    this.assert.deepEqual(
      chat.log,
      ids.map((id) => `connected:${id}`)
    )
    this.assert.deepEqual(
      chat.userStatusOutletElements.map((element) => element.id),
      ids
    )
    this.assert.deepEqual(
      chat.userStatusOutlets.map((outlet) => outlet.element.id),
      ids
    )

    await this.setAttribute("#legacy-chat", "data-chat-userStatus-outlet", ".missing")
    this.assert.equal(chat.hasUserStatusOutlet, true)
    this.assert.equal(chat.userStatusOutlet.identifier, "user-status")
    this.assert.equal(chat.userStatusOutletElement.id, "user1")

    await this.removeAttribute("#legacy-chat", "data-chat-user-status-outlet")
    this.assert.throws(() => chat.userStatusOutlet, /"userStatus" for host controller "chat".*selector ".missing"/)
  }

  "test a camelCase definition does not match a namespaced identifier"() {
    const chat = this.chat("#chat")

    this.assert.deepEqual(chat.adminUserStatusOutletElements, [this.findElement("#admin1")])
    this.assert.notOk(chat.log.includes("connected:admin1"))
  }

  "test missing outlet"() {
    const chat = this.chat("#empty-chat")

    this.assert.equal(chat.hasUserStatusOutlet, false)
    this.assert.deepEqual(chat.userStatusOutlets, [])
    this.assert.deepEqual(chat.userStatusOutletElements, [])
    this.assert.throws(() => chat.userStatusOutlet, /Missing outlet element "user-status" for host controller "chat"/)
    this.assert.throws(() => chat.userStatusOutletElement, /Missing outlet element "user-status"/)
  }

  async "test outlet callbacks"() {
    const chat = this.chat("#chat")
    this.assert.deepEqual(chat.log, ["connected:user1", "connected:user2"])
    this.assert.deepEqual(this.chat("#legacy-chat").log, ["connected:legacy-user1"])

    this.findElement("#user1").remove()
    await this.nextFrame
    this.assert.deepEqual(chat.log.slice(2), ["disconnected:user1"])

    const emptyChat = this.chat("#empty-chat")
    this.assert.deepEqual(emptyChat.log, [])

    await this.setAttribute("#empty-chat", "data-chat-user-status-outlet", "#user2")
    this.assert.deepEqual(emptyChat.log, ["connected:user2"])

    await this.removeAttribute("#empty-chat", "data-chat-user-status-outlet")
    this.assert.deepEqual(emptyChat.log.slice(1), ["disconnected:user2"])
  }

  async "test outlet controller registered after the host controller"() {
    class LateController extends Controller {
      static outlets = ["lateUser"]

      log: string[] = []

      lateUserOutletConnected(_outlet: Controller, element: Element) {
        this.log.push(element.id)
      }
    }

    await this.renderFixture(`
      <div id="late" data-controller="late" data-late-late-user-outlet="#late-user1"></div>
      <div id="late-user1" data-controller="late-user"></div>
    `)
    this.application.register("late", LateController)
    await this.nextFrame

    const late = this.application.getControllerForElementAndIdentifier(
      this.findElement("#late"),
      "late"
    ) as LateController
    this.assert.deepEqual(late.log, [])

    this.application.register("late-user", Controller)
    await this.nextFrame
    this.assert.deepEqual(late.log, ["late-user1"])
  }
}
