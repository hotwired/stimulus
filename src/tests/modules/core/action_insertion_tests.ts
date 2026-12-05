import { ApplicationTestCase } from "../../cases/application_test_case"
import { Controller } from "../../../core/controller"

const events: string[] = []

class ListenerController extends Controller {
  record(event: Event) {
    events.push(event.type)
  }
}

class AnnouncerController extends Controller {
  initialize() {
    this.dispatch("initialized")
  }

  connect() {
    this.dispatch("connected")
  }
}

export default class ActionInsertionTests extends ApplicationTestCase {
  fixtureHTML = `
    <div id="listener" data-controller="listener">
      <div id="placeholder"></div>
    </div>
  `

  setupApplication() {
    events.length = 0
    this.application.register("listener", ListenerController)
    this.application.register("announcer", AnnouncerController)
  }

  async "test an event dispatched from connect() of an inserted element invokes an ancestor's action"() {
    const element = this.createAnnouncerElement("announcer:connected->listener#record")

    this.findElement("#placeholder").replaceWith(element)
    await this.nextFrame

    this.assert.deepEqual(events, ["announcer:connected"])

    await this.triggerEvent(element, "announcer:connected")

    this.assert.deepEqual(events, ["announcer:connected", "announcer:connected"])
  }

  async "test an event dispatched from initialize() of an inserted element invokes an ancestor's action"() {
    const element = this.createAnnouncerElement("announcer:initialized->listener#record")

    this.findElement("#placeholder").replaceWith(element)
    await this.nextFrame

    this.assert.deepEqual(events, ["announcer:initialized"])
  }

  async "test an event dispatched from connect() of an added controller invokes an action added alongside it"() {
    const element = this.findElement("#listener")

    element.setAttribute("data-action", "announcer:connected->listener#record")
    element.setAttribute("data-controller", "listener announcer")
    await this.nextFrame

    this.assert.deepEqual(events, ["announcer:connected"])
  }

  async "test an event dispatched from connect() of a registered controller invokes an action added before registering"() {
    const element = this.findElement("#placeholder")

    this.application.unload("announcer")
    await this.setAttribute(element, "data-controller", "announcer")

    element.setAttribute("data-action", "announcer:connected->listener#record")
    this.application.register("announcer", AnnouncerController)
    await this.nextFrame

    this.assert.deepEqual(events, ["announcer:connected"])
  }

  private createAnnouncerElement(action: string) {
    const element = document.createElement("div")
    element.setAttribute("data-controller", "announcer")
    element.setAttribute("data-action", action)
    return element
  }
}
