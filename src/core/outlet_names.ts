import { dasherize } from "./string_helpers"

// An outlet name is the identifier of the outlet's controller. A camelCase definition can stand
// for a controller registered under that exact identifier or under its kebab-case form.
export function outletNamesForDefinition(definition: string): string[] {
  return /^[^A-Z-][^-]*[A-Z]/.test(definition) ? [definition, dasherize(definition)] : [definition]
}
