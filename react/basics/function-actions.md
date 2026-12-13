---
sidebar_position: 4.1
---

# Function actions

You can write an action as a function and dispatch it without `new`. For example,
`store.dispatch(Increment(3))` adds 3 to a counter.

## Write your first action

Here's the complete example. You can put it all in one file.

```ts
import { configureActions, createStore } from 'kiss-for-react';

type State = { count: number };

const createAction = configureActions<State>();

const Increment = (amount: number) => createAction({
  type: Increment,

  reduce(): State {
    return { ...this.state, count: this.state.count + amount };
  },
});

const store = createStore<State>({ initialState: { count: 0 } });

store.dispatch(Increment(3));
console.log(store.state.count); // 3
```

Call `configureActions<State>()` once to tell TypeScript what your state looks like.
You can reuse the same `createAction` for all your actions. If you keep your actions
in separate files, export `createAction` and import it wherever you need it.

Each call to `createAction` needs two things.

* **`type`** identifies the action. Use the function itself, as in `type: Increment`.
* **`reduce()`** reads the current state from `this.state` and returns the new state.
  Return `null` to leave the state unchanged.

Notice how `reduce()` uses `amount` directly. All the methods in the action can
use the arguments you pass to `Increment`.

Calling `Increment(3)` creates an action. Dispatching it runs the action.
You can dispatch each action only once, so call `Increment` again for each dispatch.

You can mix function actions and class actions in the same store. When an example
uses `new Increment(3)`, write `Increment(3)` for the function version.

## Use `this` inside an action

Write `reduce(): State { ... }` as a method so that `this` refers to the action.
If you write `reduce: () => ...`, the arrow function gets `this` from outside the action.

You can also add your own methods and getters. Here, `this.canDecrement`
checks whether the counter can go down by one without going below zero.

```ts
const Decrement = () => createAction({
  type: Decrement,

  get canDecrement(): boolean {
    return this.state.count >= 1;
  },

  reduce(): State | null {
    if (!this.canDecrement) return null;
    return { ...this.state, count: this.state.count - 1 };
  },
});
```

## Share service types across function actions

Pass the types of your services, environment and settings to `configureActions` once.

```ts
const createAction = configureActions<State, Dependencies, Environment, Config>();
```

Actions created with this function can read `this.deps`, `this.env` and `this.config`.
Class actions can declare the same types on a base action or on an individual class.
See [examples of all three approaches](../miscellaneous/dependency-injection#accessing-them-in-actions).

## Write an async action

Suppose you want to wait one second before adding to the counter. The user
might change the count while you wait.

```ts
import type { AsyncReducer } from 'kiss-for-react';

const IncrementLater = (amount: number) => createAction({
  type: IncrementLater,

  async reduce(): AsyncReducer<State> {
    await new Promise(resolve => setTimeout(resolve, 1000));
    return state => ({ ...state, count: state.count + amount });
  },
});
```

An async reducer returns a **function** that receives the latest state.
If the count goes from 3 to 5 while `IncrementLater(2)` waits, the result is 7.
You can also return `null` to leave the state unchanged.

## Check whether an action is running

When you [dispatch an action](./dispatching-actions), call the function with its
arguments. When you [check its status](./wait-fail-succeed), pass the function itself.

```ts
store.dispatch(IncrementLater(2));
const waiting = store.isWaiting(IncrementLater); // true
```

In a React component, pass the same function to `useIsWaiting`.

```tsx
const waiting = useIsWaiting(IncrementLater);
```

Define your action functions outside React components so the hooks see the same
function each time the component renders.

## TypeScript return types

With `configureActions<State>()`, TypeScript knows what `Increment` returns.
You still need to specify what `reduce()` and any getters return.

| What you write | Return type |
| --- | --- |
| `reduce()` | `State`, `State \| null` or `null` |
| `async reduce()` | `AsyncReducer<State>` or `Promise<null>` |
| A getter | The type of its value, such as `boolean` |
| `abortReduce()` or `shouldRetry()` | `boolean` |
| `createPollingAction()` | `KissAction<State>` |

For other Kiss methods, add a return type if the result depends on `this`.
The [Kiss linter](../intro#linter) can point out missing return types.

If you import `createAction` directly from `kiss-for-react`, you also need to give
each action function a return type. For example, write
`const Increment = (amount: number): KissAction<State> => createAction({ ... })`.
Using `configureActions<State>()` as shown above saves you that step.
