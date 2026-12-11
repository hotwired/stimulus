import { ApplicationTestCase } from "../../cases/application_test_case"
import { Controller } from "../../../core/controller"

const log: string[] = []

class GalleryController extends Controller {
  static outlets = ["3d-viewer"]

  connect() {
    log.push("gallery#connect")
  }

  "3dViewerOutletConnected"(_outlet: Controller, element: Element) {
    log.push(`3dViewerOutletConnected:${element.id}`)
  }

  "3dViewerOutletDisconnected"(_outlet: Controller, element: Element) {
    log.push(`3dViewerOutletDisconnected:${element.id}`)
  }
}

export default class OutletLeadingDigitIdentifierTests extends ApplicationTestCase {
  fixtureHTML = `
    <div id="gallery" data-controller="gallery" data-gallery-3d-viewer-outlet=".viewer"></div>
    <div id="viewer1" class="viewer" data-controller="3d-viewer"></div>
  `

  setupApplication() {
    log.length = 0
    this.application.register("gallery", GalleryController)
    this.application.register("3d-viewer", Controller)
  }

  async "test outlet callbacks for an outlet identifier that starts with a digit"() {
    this.assert.deepEqual(log, ["gallery#connect", "3dViewerOutletConnected:viewer1"])

    const element = document.createElement("div")
    element.id = "viewer2"
    element.className = "viewer"
    element.setAttribute("data-controller", "3d-viewer")
    this.fixtureElement.appendChild(element)
    await this.nextFrame

    this.assert.deepEqual(log.slice(2), ["3dViewerOutletConnected:viewer2"])

    this.findElement("#viewer1").remove()
    await this.nextFrame

    this.assert.deepEqual(log.slice(3), ["3dViewerOutletDisconnected:viewer1"])
  }
}
