import { Controller } from "../../core/controller"

export class ChangeController extends Controller {
  static targets = ["item", "other"]

  elementMutations: MutationRecord[][] = []
  itemMutations: MutationRecord[][] = []

  elementChanged(mutations: MutationRecord[]) {
    this.elementMutations.push(mutations)
  }

  itemTargetChanged(mutations: MutationRecord[]) {
    this.itemMutations.push(mutations)
  }
}
