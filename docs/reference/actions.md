---
permalink: /reference/actions.html
order: 02
---

# Actions

_Actions_ are how you handle DOM events in your controllers.

<meta data-controller="callout" data-callout-text-value="click->gallery#next">

```html
<div data-controller="gallery">
  <button data-action="click->gallery#next">…</button>
</div>
```

<meta data-controller="callout" data-callout-text-value="next">

```js
// controllers/gallery_controller.js
import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  next(event) {
    // …
  }
}
```

An action is a connection between:

* a controller method
* the controller's element
* a DOM event listener

## Descriptors

The `data-action` value `click->gallery#next` is called an _action descriptor_. In this descriptor:

* `click` is the name of the DOM event to listen for
* `gallery` is the controller identifier
* `next` is the name of the method to invoke

### Event Shorthand

Stimulus lets you shorten the action descriptors for some common element/event pairs, such as the button/click pair above, by omitting the event name:

<meta data-controller="callout" data-callout-text-value="gallery#next">

```html
<button data-action="gallery#next">…</button>
```

The full set of these shorthand pairs is as follows:

Element           | Default Event
----------------- | -------------
a                 | click
button            | click
details           | toggle
form              | submit
input             | input
input type=submit | click
select            | change
textarea          | input


## KeyboardEvent Filter

There may be cases where [KeyboardEvent](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent) Actions should only call the Controller method when certain keystrokes are used.

You can install an event listener that responds only to the `Escape` key by adding `.esc` to the event name of the action descriptor, as in the following example.

```html
<div data-controller="modal"
     data-action="keydown.esc->modal#close" tabindex="0">
</div>
```

This will only work if the event being fired is a keyboard event.

The correspondence between these filter and keys is shown below.

Filter    | Key Name
--------  | --------
enter     | Enter
tab       | Tab
esc       | Escape
space     | " "
up        | ArrowUp
down      | ArrowDown
left      | ArrowLeft
right     | ArrowRight
home      | Home
end       | End
page_up   | PageUp
page_down | PageDown
[a-z]     | [a-z]
[0-9]     | [0-9]

When a key produces a single non-Latin letter, a letter filter can also match its physical key position. For example, `keydown.k` can match `л` on the K key of a Russian layout.

This fallback applies outside text composition and without Alt or AltGraph. A mapping for the typed character takes precedence.

To filter by another key, add a mapping to `keyMappings` in a custom schema.

```javascript
import { Application, defaultSchema } from "@hotwired/stimulus"

const customSchema = {
  ...defaultSchema,
  keyMappings: { ...defaultSchema.keyMappings, rename: "F2" },
}

const app = Application.start(document.documentElement, customSchema)
```

Use `rename` as the key filter. With the button focused, pressing `F2` invokes the same action as activating the button.

```html
<button type="button" data-controller="file" aria-keyshortcuts="F2"
        data-action="click->file#rename keydown.rename->file#rename">
  Rename Report.pdf
</button>
```

If you want to subscribe to a compound filter using a modifier key, you can write it like `ctrl+a`.

```html
<div data-action="keydown.ctrl+a->listbox#selectAll" role="option" tabindex="0">...</div>
```

The list of supported modifier keys is shown below.

| Modifier | Notes              |
| -------- | ------------------ |
| `alt`    | `option` on MacOS  |
| `ctrl`   |                    |
| `meta`   | Command key on MacOS |
| `shift`  |                    |

### Global Events

Sometimes a controller needs to listen for events dispatched on the global `window` or `document` objects.

You can append `@window` or `@document` to the event name (along with any filter modifier) in an action descriptor to install the event listener on `window` or `document`, respectively, as in the following example:

<meta data-controller="callout" data-callout-text-value="resize@window">

```html
<div data-controller="gallery"
     data-action="resize@window->gallery#layout">
</div>
```

### Options

You can append one or more _action options_ to an action descriptor if you need to specify [DOM event listener options](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#Parameters).

<meta data-controller="callout" data-callout-text-value=":!passive">
<meta data-controller="callout" data-callout-text-value=":capture">

```html
<div data-controller="gallery"
     data-action="scroll->gallery#layout:!passive">
  <img data-action="click->gallery#open:capture">
```

Stimulus supports the following action options:

Action option | DOM event listener option
------------- | -------------------------
`:capture`    | `{ capture: true }`
`:once`       | `{ once: true }`
`:passive`    | `{ passive: true }`
`:!passive`   | `{ passive: false }`

On top of that, Stimulus also supports the following action options which are not natively supported by the DOM event listener options:

Custom action option | Description
-------------------- | -----------
`:stop`              | calls `.stopPropagation()` on the event before invoking the method
`:prevent`           | calls `.preventDefault()` on the event before invoking the method
`:self`              | only invokes the method if the event was fired by the element itself

You can register your own action options with the `Application.registerActionOption` method.

For example, consider that a `<details>` element will dispatch a [toggle][]
event whenever it's toggled. A custom `:open` action option would help
to route events whenever the element is toggled _open_:

```javascript
import { Application } from "@hotwired/stimulus"

const application = Application.start()

application.registerActionOption("open", ({ event }) => {
  if (event.type == "toggle") {
    return event.target.open == true
  } else {
    return true
  }
})
```

Similarly, a custom `:!open` action option could route events whenever the
element is toggled _closed_. Declaring the action descriptor option with a `!`
prefix will yield a `value` argument set to `false` in the callback:

```javascript
import { Application } from "@hotwired/stimulus"

const application = Application.start()

application.registerActionOption("open", ({ event, value }) => {
  if (event.type == "toggle") {
    return event.target.open == value
  } else {
    return true
  }
})
```

Beyond boolean values, a custom action option can also capture a string value by
wrapping it in parentheses. Declaring the option as `:name(value)` will yield a
`value` argument set to the string `"value"` in the callback. This is useful for
parameterizing an option, such as a `:throttled(500)` option that ignores events
arriving within a configurable number of milliseconds of the previous one:

<meta data-controller="callout" data-callout-text-value=":throttled(500)">

```html
<div data-controller="gallery"
     data-action="scroll->gallery#layout:throttled(500)">
</div>
```

```javascript
import { Application } from "@hotwired/stimulus"

const application = Application.start()

let lastInvokedAt = 0

application.registerActionOption("throttled", ({ value }) => {
  const wait = Number(value)
  const elapsed = Date.now() - lastInvokedAt

  if (elapsed > wait) {
    lastInvokedAt = Date.now()
    return true
  } else {
    return false
  }
})
```

Values captured this way are always passed as strings, so convert them to the
type you need (for example, with `Number(value)`) inside the callback.

In order to prevent the event from being routed to the controller action, the
`registerActionOption` callback function must return `false`. Otherwise, to
route the event to the controller action, return `true`.

The callback accepts a single object argument with the following keys:

| Name       | Description                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| name       | String: The option's name (`"open"` in the example above)                                             |
| value      | Boolean or String: The value of the option (`:open` yields `true`, `:!open` yields `false`, `:name(value)` yields the string `"value"`) |
| event      | [Event][]: The event instance, including with the `params` action parameters on the submitter element |
| element    | [Element]: The element where the action descriptor is declared                                        |
| controller | The `Controller` instance which would receive the method call                                         |

[toggle]: https://developer.mozilla.org/en-US/docs/Web/API/HTMLDetailsElement/toggle_event
[Event]: https://developer.mozilla.org/en-US/docs/web/api/event
[Element]: https://developer.mozilla.org/en-US/docs/Web/API/element

## Event Objects

An _action method_ is the method in a controller which serves as an action's event listener.

The first argument to an action method is the DOM _event object_. You may want access to the event for a number of reasons, including:

* to read the key code from a keyboard event
* to read the coordinates of a mouse event
* to read data from an input event
* to read params from the action submitter element
* to prevent the browser's default behavior for an event
* to find out which element dispatched an event before it bubbled up to this action

The following basic properties are common to all events:

Event Property      | Value
------------------- | -----
event.type          | The name of the event (e.g. `"click"`)
event.target        | The target that dispatched the event (i.e. the innermost element that was clicked)
event.currentTarget | The target on which the event listener is installed (either the element with the `data-action` attribute, or `document` or `window`)
event.params        | The action params passed by the action submitter element

<br>The following event methods give you more control over how events are handled:

Event Method            | Result
----------------------- | ------
event.preventDefault()  | Cancels the event's default behavior (e.g. following a link or submitting a form)
event.stopPropagation() | Stops the event before it bubbles up to other listeners on parent elements

## Multiple Actions

The `data-action` attribute's value is a space-separated list of action descriptors.

It's common for any given element to have many actions. For example, the following input element calls a `field` controller's `highlight()` method when it gains focus, and a `search` controller's `update()` method every time the element's value changes:

<meta data-controller="callout" data-callout-text-value="focus->field#highlight">
<meta data-controller="callout" data-callout-text-value="input->search#update">

```html
<input type="text" data-action="focus->field#highlight input->search#update">
```

When an element has more than one action for the same event, Stimulus invokes the actions from left to right in the order that their descriptors appear.

If any of those actions use `:capture`, `:once`, `:passive`, or `:!passive`, actions with different options can run in a different order. Use the same options on those actions when their order matters.

The action chain can be stopped at any point by calling `Event#stopImmediatePropagation()` within an action. Any remaining actions for the event will be ignored.

```javascript
highlight(event) {
  event.stopImmediatePropagation()
  // ...
}
```

## Missing Action Handlers

Define `actionHandlerMissing(methodName, event)` to handle actions that name an absent property on your controller. The callback receives the name from the action descriptor and the action event, including its parameters.

By default, Stimulus reports missing action handlers through `Application#handleError`. It also reports errors for non-function properties and for exceptions or promise rejections from the callback.

A [Turbo refresh with morphing](https://turbo.hotwired.dev/handbook/page_refreshes) can update the HTML while keeping the current JavaScript and its state. After a deployment, the new HTML may reference an action method that is missing from the loaded JavaScript. A shared `ApplicationController` can defer a full reload until a user invokes that action.

```js
import { Controller } from "@hotwired/stimulus"

export default class ApplicationController extends Controller {
  actionHandlerMissing(_methodName, event) {
    event.preventDefault()
    window.location.reload()
  }
}
```

For controllers that extend `ApplicationController`, invoking any missing action reloads the page. The user can then retry the action.

## Naming Conventions

Always use camelCase to specify action names, since they map directly to methods on your controller.

Avoid action names that simply repeat the event's name, such as `click`, `onClick`, or `handleClick`:

<meta data-controller="callout" data-callout-text-value="#click" data-callout-type-value="avoid">

```html
<button data-action="click->profile#click">Don't</button>
```

Instead, name your action methods based on what will happen when they're called:

<meta data-controller="callout" data-callout-text-value="#showDialog" data-callout-type-value="prefer">

```html
<button data-action="click->profile#showDialog">Do</button>
```

This will help you reason about the behavior of a block of HTML without having to look at the controller source.

## Action Parameters

Actions can have parameters that are be passed from the submitter element. They follow the format of `data-[identifier]-[param-name]-param`. Parameters must be specified on the same element as the action they intend to be passed to is declared.

All parameters are automatically typecast to either a `Number`, `String`, `Object`, or `Boolean`, inferred by their value:

Data attribute                                  | Param                | Type
----------------------------------------------- | -------------------- | --------
`data-item-id-param="12345"`                    | `12345`              | Number
`data-item-url-param="/votes"`                  | `"/votes"`           | String
`data-item-payload-param='{"value":"1234567"}'` | `{ value: 1234567 }` | Object
`data-item-active-param="true"`                 | `true`               | Boolean

To preserve every digit of a large numeric ID, enclose it in double quotes inside the attribute value. For example, `data-item-id-param='"676280779033907854"'` passes the string `"676280779033907854"` in `event.params.id`.

<br>Consider this setup:

```html
<div data-controller="item spinner">
  <button data-action="item#upvote spinner#start" 
    data-item-id-param="12345" 
    data-item-url-param="/votes"
    data-item-payload-param='{"value":"1234567"}' 
    data-item-active-param="true">…</button>
</div>
```

It will call both `ItemController#upvote` and `SpinnerController#start`, but only the former will have any parameters passed to it:

```js
// ItemController
upvote(event) {
  // { id: 12345, url: "/votes", active: true, payload: { value: 1234567 } }
  console.log(event.params) 
}

// SpinnerController
start(event) {
  // {}
  console.log(event.params) 
}
```

If we don't need anything else from the event, we can destruct the params:

```js
upvote({ params }) {
  // { id: 12345, url: "/votes", active: true, payload: { value: 1234567 } }
  console.log(params) 
}
```

Or destruct only the params we need, in case multiple actions on the same controller share the same submitter element:

```js
upvote({ params: { id, url } }) {
  console.log(id) // 12345
  console.log(url) // "/votes"
}
```

If an action needs its parameters after an `await` or in a callback that runs later, capture them when the action starts, as in the examples above. Stimulus can replace `event.params` as it processes other actions for the same event.
