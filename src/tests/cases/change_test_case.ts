import { ChangeController } from "../controllers/change_controller"
import { ControllerTestCase } from "./controller_test_case"

export class ChangeTestCase extends ControllerTestCase(ChangeController) {
  fixtureHTML = `
    <div data-controller="${this.identifier}" id="root">
      <div data-${this.identifier}-target="item" id="item1"></div>
      <div data-${this.identifier}-target="item" id="item2"></div>
      <div data-${this.identifier}-target="other" id="other1"></div>
    </div>
  `
}
