---
permalink: /reference/targets.html
order: 03
---

# Targets

_Targets_ let you reference important elements by name.

<meta data-controller="callout" data-callout-text-value="search.query">
<meta data-controller="callout" data-callout-text-value="search.errorMessage">
<meta data-controller="callout" data-callout-text-value="search.results">

```html
<div data-controller="search">
  <input type="text" data-search-target="query">
  <div data-search-target="errorMessage"></div>
  <div data-search-target="results"></div>
</div>
```

## Attributes and Names

The `data-search-target` attribute is called a _target attribute_, and its value is a space-separated list of _target names_ which you can use to refer to the element in the `search` controller.

<meta data-controller="callout" data-callout-text-value="search">
<meta data-controller="callout" data-callout-text-value="results">

```html
<div data-controller="s​earch">
  <div data-search-target="results"></div>
</div>
```

## Definitions

Define target names in your controller class using the `static targets` array:

```js
// controllers/search_controller.js
import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = [ "query", "errorMessage", "results" ]
  // …
}
```

## Properties

For each target name defined in the `static targets` array, Stimulus adds the following properties to your controller, where `[name]` corresponds to the target's name:

Kind        | Name                   | Value
----------- | ---------------------- | -----
Singular    | `this.[name]Target`    | The first matching target in scope
Plural      | `this.[name]Targets`   | An array of all matching targets in scope
Existential | `this.has[Name]Target` | A boolean indicating whether there is a matching target in scope

<br>**Note:** Accessing the singular target property will throw an error when there is no matching element.

## Shared Targets

Elements can have more than one target attribute, and it's common for targets to be shared by multiple controllers.

<meta data-controller="callout" data-callout-text-value="data-search-target=&quot;projects&quot;">
<meta data-controller="callout" data-callout-text-value="data-search-target=&quot;messages&quot;">
<meta data-controller="callout" data-callout-text-value="data-checkbox-target=&quot;input&quot;">

```html
<form data-controller="search checkbox">
  <input type="checkbox" data-search-target="projects" data-checkbox-target="input">
  <input type="checkbox" data-search-target="messages" data-checkbox-target="input">
  …
</form>
```

In the example above, the checkboxes are accessible inside the `search` controller as `this.projectsTarget` and `this.messagesTarget`, respectively.

Inside the `checkbox` controller, `this.inputTargets` returns an array with both checkboxes.

## Optional Targets

If your controller needs to work with a target which may or may not be present, condition your code based on the value of the existential target property:

```js
if (this.hasResultsTarget) {
  this.resultsTarget.innerHTML = "…"
}
```

## Connected and Disconnected Callbacks

Target _element callbacks_ let you respond whenever a target element is added or
removed within the controller's element.

Define a method `[name]TargetConnected` or `[name]TargetDisconnected` in the controller, where `[name]` is the name of the target you want to observe for additions or removals. The method receives the element as the first argument.

Stimulus invokes each element callback any time its target elements are added or removed. When the controller is connected or disconnected from the document, these callbacks are invoked *before* `connect()` and *after* `disconnect()` lifecycle hooks.

```js
export default class extends Controller {
  static targets = [ "item" ]

  itemTargetConnected(element) {
    this.sortElements(this.itemTargets)
  }

  itemTargetDisconnected(element) {
    this.sortElements(this.itemTargets)
  }

  // Private
  sortElements(itemTargets) { /* ... */ }
}
```

**Note** When `[name]TargetConnected` or `[name]TargetDisconnected` adds or
removes a target with a matching name, Stimulus skips the corresponding
connection or disconnection callback.

## Changed Callbacks

Define a method `[name]TargetChanged` in the controller, where `[name]` is the name of the target you want to observe for changes. Stimulus batches changes to the target elements' attributes, text, or descendants and passes an array of [`MutationRecord`](https://developer.mozilla.org/en-US/docs/Web/API/MutationRecord) instances to the callback. A batch can include changes to several targets of the same name. The `target` of each record is the node where the change occurred, which can be a descendant of a Stimulus target.

```js
export default class extends Controller {
  static targets = [ "item" ]

  itemTargetChanged(mutations) {
    for (const mutation of mutations) {
      console.log(mutation.type, mutation.target)
    }
  }
}
```

Changes made to a target inside its `[name]TargetConnected()` callback can be included in a batch. A batch can also include changes to a target that has already disconnected by the time `[name]TargetChanged()` runs.

The same pattern is available for the controller's own element through an `elementChanged(mutations)` method. See [Lifecycle Callbacks](/reference/lifecycle-callbacks#changes).

## Naming Conventions

Always use camelCase to specify target names, since they map directly to properties on your controller:

```html
<span data-search-target="camelCase"></span>
<span data-search-target="do-not-do-this"></span>
```

```js
export default class extends Controller {
  static targets = [ "camelCase" ]
}
```
