import { defaultSchema } from "../../../core/schema"
import { dasherize } from "../../../core/string_helpers"
import { ApplicationTestCase } from "../../cases/application_test_case"
import { Controller } from "../../../core/controller"

class ChatController extends Controller {
  static outlets = ["userStatus"]

  userStatusOutletElements!: Element[]
  hasUserStatusOutlet!: boolean
  log: string[] = []

  userStatusOutletConnected(_outlet: Controller, element: Element) {
    this.log.push(`connected:${element.id}`)
  }

  userStatusOutletDisconnected(_outlet: Controller, element: Element) {
    this.log.push(`disconnected:${element.id}`)
  }
}

export default class CustomOutletAttributeTests extends ApplicationTestCase {
  schema = {
    ...defaultSchema,
    outletAttributeForScope: (identifier: string, outlet: string) => `data-${identifier}-${dasherize(outlet)}-outlet`,
  }

  fixtureHTML = `
    <div id="chat" data-controller="chat" data-chat-user-status-outlet="#user1"></div>
    <div id="user1" data-controller="user-status"></div>
    <div id="user2" data-controller="user-status"></div>
  `

  setupApplication() {
    this.application.register("chat", ChatController)
    this.application.register("user-status", Controller)
  }

  async "test a camelCase definition with a schema that dasherizes outlet names"() {
    const chat = this.application.getControllerForElementAndIdentifier(
      this.findElement("#chat"),
      "chat"
    ) as ChatController

    this.assert.equal(chat.hasUserStatusOutlet, true)
    this.assert.deepEqual(chat.log, ["connected:user1"])

    await this.setAttribute("#chat", "data-chat-user-status-outlet", "#user2")
    this.assert.deepEqual(chat.userStatusOutletElements, [this.findElement("#user2")])
    this.assert.deepEqual(chat.log.slice(1).sort(), ["connected:user2", "disconnected:user1"])
  }
}
