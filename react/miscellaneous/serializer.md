---
sidebar_position: 4.5
---

# Serializer

If your state consists of [plain objects](../basics/store-and-state#state-as-a-plain-javascript-object)
and arrays containing only JSON values,
`JSON.stringify()` and `JSON.parse()` are enough to save and restore it.

If your state contains [class instances](../basics/store-and-state#state-as-an-es6-class),
use `Serializer` to restore their methods.
For example, `JSON.parse()` turns a saved `TodoItem` into a plain object. You can
read its text, but you can't call `toggleCompleted()`. With `Serializer`, you can do both.

`Serializer` also restores values like `Date` and `Map`, even inside plain objects.

`ClassPersistor` calls `Serializer` for you. See
[How to set up ClassPersistor](./persistor#classpersistor) for an example.

You can also use `Serializer` on its own, without a store.

## Save and restore a todo list

```ts
import { Serializer } from 'kiss-for-react';

class TodoItem {
  static readonly typeName = 'TodoItem';

  constructor(
    public readonly text: string,
    public readonly completed = false,
  ) {}

  toggleCompleted() {
    return new TodoItem(this.text, !this.completed);
  }
}

class State {
  static readonly typeName = 'State';

  constructor(public readonly todos: readonly TodoItem[]) {}
}

const state = new State([new TodoItem('Buy milk')]);

const json = Serializer.serialize(state);
const restored: State = Serializer.deserialize(json, [State, TodoItem]);

const todo = restored.todos[0];
console.log(todo instanceof TodoItem); // true
console.log(todo.text); // 'Buy milk'
console.log(todo.toggleCompleted().completed); // true
```

`Serializer.serialize(state)` returns a JSON string you can save directly.
You don't need to register anything to save it.

For [server-side rendering](./server-side-rendering#the-state-travels-as-json),
you can import `Serializer` from `kiss-for-react/server`.

## Which classes do I need to supply?

To restore a value, Kiss needs **every custom class in the saved data**. In the
example above, Kiss needs both `State` and `TodoItem` because the array inside
`State` contains `TodoItem` objects. Built-in types like `Date` need no registration.

If you use [`ClassPersistor`](./persistor#classpersistor), list all the custom classes
your state can contain in `classesToSerialize`. Kiss handles registration for you.

If you call `Serializer.deserialize()` yourself, you have two choices.

* **For one call**, pass the classes as the second argument, as in
  `Serializer.deserialize(json, [State, TodoItem])`.
* **For all later calls**, register the classes once when your app starts.
  Then you can omit the list when you read the data.

```ts
Serializer.registerClasses([State, TodoItem]);

const savedState: State = Serializer.deserialize(json);
```

For a single class, use `Serializer.registerClasses([TodoItem])`.
In tests, `Serializer.clearRegisteredClasses()` clears all registrations,
including those made by `ClassPersistor`.

## Stable class names

The **saved name** tells Kiss what to write in the JSON. The **class list**
tells Kiss which class to create when it reads that name.

[`ClassPersistor`](./persistor#class-names-and-minification) requires a stable
name for each custom class. If you use `Serializer` directly, you can omit the
name. Kiss then uses the JavaScript class name, which can change when you
rename a class or your build tools shorten its name.

For example, if you rename `TodoItem` to `Task`, keep the old name in the JSON.
You can do this in either of two ways.

**With a static field**

```ts
class Task {
  static readonly typeName = 'TodoItem';

  constructor(readonly text: string) {}
}
```

**With a decorator**

```ts
import { stateClass } from 'kiss-for-react';

@stateClass('TodoItem')
class Task {
  constructor(readonly text: string) {}
}
```

Both versions save `Task` objects as `'TodoItem'`. To read the old JSON,
pass `Task` to `Serializer.deserialize(json, [State, Task])`.

Give each class, including each subclass, a unique, nonempty name.
Names starting with `@` are reserved for built-in types.

## Supported values

Kiss handles plain objects, arrays and your own classes. You can also use these
values without registering them.

* `Date`, `RegExp`, `Map` and `Set`
* `undefined`, `NaN`, `Infinity`, `-Infinity`, `-0` and `bigint`
* Typed arrays, `ArrayBuffer`, `SharedArrayBuffer` and `DataView`
* Standard errors, including `AggregateError`
* `Intl` objects such as `Intl.DateTimeFormat` and `Intl.NumberFormat`

For example, if you save a `Map` of todos, only `TodoItem` needs to be on the list.

```ts
const todos = new Map([['first', new TodoItem('Buy milk')]]);
const saved = Serializer.serialize(todos);
const byId: Map<string, TodoItem> = Serializer.deserialize(saved, [TodoItem]);

console.log(byId.get('first') instanceof TodoItem); // true
```

Kiss restores [`Evt` and `EvtState`](./persistor#events) as spent events so that
an old event won't fire again.

## Choose which properties to save

Suppose you want to trim the text of a draft and leave out a temporary message.
Pass the options as the second argument to `serialize()`.

```ts
const draft = { text: '  Buy milk  ', message: 'Saving...' };

const savedDraft = Serializer.serialize(draft, {
  ignoreProperties: ['message'],
  interceptProperties: {
    text: (value: string) => value.trim(),
  },
});

console.log(Serializer.deserialize(savedDraft)); // { text: 'Buy milk' }
console.log(draft.text); // '  Buy milk  '
```

`ignoreProperties` skips the listed fields. `interceptProperties` changes the
saved values and leaves the original object alone. If you list a field in both
options, Kiss skips it.

## Choose how to restore properties

Pass the options as the third argument to `deserialize()`. Use `[]` for the
class list if you have no custom classes to supply.

```ts
const envelope = Serializer.serialize({ id: 1, data: { count: 3 } });

const result = Serializer.deserialize(envelope, [], {
  rawProperties: ['data'],
});

console.log(result.data); // '{"count":3}'
```

| Option | When to use it |
| --- | --- |
| `rawProperties` | Keep a field as JSON text so you can read it later. |
| `ignoreProperties` | Skip a saved field. If the constructor sets a default, the default stays in place. |
| `fieldsForConstructorParameters` | Pass saved fields to the constructor in the order you list them. |

For example, if a constructor needs the saved text to run, use
`{ fieldsForConstructorParameters: ['text'] }`. Kiss passes the saved values
before it restores nested objects. Keep constructors free of side effects. Kiss
may try a constructor more than once or restore an object even if the constructor throws.

These options and the options for `serialize()` apply only to the **top-level object**. For example, ignoring `text` on `State` won't remove `text` from its todos.

## Limits and errors

* Circular references cause an error. If two fields point to the same object,
  Kiss restores two separate copies.
* Kiss skips fields that hold functions or symbols. It also skips symbol keys
  and JavaScript private fields such as `#password`.
* Kiss can't save a `Promise`, `WeakMap` or `WeakSet`. Saving a function or symbol
  on its own or as an array item also throws an error.
* `deserialize()` throws if the JSON is invalid or a saved class is missing.
  A TypeScript annotation like `: State` doesn't check the saved data. If you
  change the fields in a class, you may need to update old data when you read it.
