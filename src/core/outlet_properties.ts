import type { Constructor } from "./constructor"
import type { Controller } from "./controller"
import { readInheritableStaticArrayValues } from "./inheritable_statics"
import { outletNamesForDefinition } from "./outlet_names"
import { capitalize, namespaceCamelize } from "./string_helpers"

export function OutletPropertiesBlessing<T>(constructor: Constructor<T>) {
  const outlets = readInheritableStaticArrayValues(constructor, "outlets")
  return outlets.reduce((properties: any, outletDefinition: any) => {
    return Object.assign(properties, propertiesForOutletDefinition(outletDefinition))
  }, {} as PropertyDescriptorMap)
}

function getOutletController(controller: Controller, element: Element, identifier: string) {
  return controller.application.getControllerForElementAndIdentifier(element, identifier)
}

function getControllerAndEnsureConnectedScope(controller: Controller, element: Element, outletName: string) {
  let outletController = getOutletController(controller, element, outletName)
  if (outletController) return outletController

  controller.application.router.proposeToConnectScopeForElementAndIdentifier(element, outletName)

  outletController = getOutletController(controller, element, outletName)
  if (outletController) return outletController
}

function getOutletControllers(controller: Controller, outletName: string) {
  return controller.outlets
    .findAll(outletName)
    .map((outletElement: Element) => {
      const outletController = getControllerAndEnsureConnectedScope(controller, outletElement, outletName)

      if (outletController) return outletController

      console.warn(
        `The provided outlet element is missing an outlet controller "${outletName}" instance for host controller "${controller.identifier}"`,
        outletElement
      )
    })
    .filter((controller) => controller) as Controller[]
}

function propertiesForOutletDefinition(definition: string) {
  const camelizedName = namespaceCamelize(definition)
  const names = outletNamesForDefinition(definition)

  const nameFor = ({ outlets }: Controller) => {
    if (names.length == 1) return definition

    return (
      names.find((name) => outlets.has(name)) ??
      names.find((name) => outlets.getSelectorForOutletName(name) !== null) ??
      names[names.length - 1]
    )
  }

  return {
    [`${camelizedName}Outlet`]: {
      get(this: Controller) {
        const name = nameFor(this)
        const outletElement = this.outlets.find(name)
        const selector = this.outlets.getSelectorForOutletName(name)

        if (outletElement) {
          const outletController = getControllerAndEnsureConnectedScope(this, outletElement, name)

          if (outletController) return outletController

          throw new Error(
            `The provided outlet element is missing an outlet controller "${name}" instance for host controller "${this.identifier}"`
          )
        }

        throw new Error(
          `Missing outlet element "${name}" for host controller "${this.identifier}". Stimulus couldn't find a matching outlet element using selector "${selector}".`
        )
      },
    },

    [`${camelizedName}Outlets`]: {
      get(this: Controller) {
        return names.reduce(
          (controllers, name) => [...controllers, ...getOutletControllers(this, name)],
          [] as Controller[]
        )
      },
    },

    [`${camelizedName}OutletElement`]: {
      get(this: Controller) {
        const name = nameFor(this)
        const outletElement = this.outlets.find(name)
        const selector = this.outlets.getSelectorForOutletName(name)

        if (outletElement) {
          return outletElement
        } else {
          throw new Error(
            `Missing outlet element "${name}" for host controller "${this.identifier}". Stimulus couldn't find a matching outlet element using selector "${selector}".`
          )
        }
      },
    },

    [`${camelizedName}OutletElements`]: {
      get(this: Controller) {
        return this.outlets.findAll(...names)
      },
    },

    [`has${capitalize(camelizedName)}Outlet`]: {
      get(this: Controller) {
        return names.some((name) => this.outlets.has(name))
      },
    },
  }
}
