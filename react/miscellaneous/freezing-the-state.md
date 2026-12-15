---
sidebar_position: 10
---

# Freezing the state

State must be immutable, and it's up to you and your AI agent to make sure it's not
mutated. However, Kiss helps you catch accidental changes right where they happen.

When Kiss detects development or test mode, it automatically uses
`Object.freeze()` to freeze the initial state and each new state the store receives.
It freezes nested objects and arrays recursively without calling getters. Kiss skips
objects that are already frozen, which helps keep the performance cost low.

In strict mode, if you try to change a frozen field, JavaScript throws a `TypeError`. Note
that JavaScript modules automatically run in strict mode, so most React apps already use
it.

```ts
// Throws a TypeError in strict mode
store.state.count++;
```

If your app is running in production or Kiss can't detect the environment,
Kiss does **not** freeze the state by default.

## Overriding the default

Pass `freezeState: true` when you create the store to enable freezing in any environment.
Pass `freezeState: false` to disable it.

```ts
const store = createStore({ 
  initialState: { count: 0 }, 
  freezeState: true // Here! 
});
```

## Limitations

Because of JavaScript limitations, freezing can't prevent every change. For example,
`date.setTime()`, `map.set()` and `set.add()` still work on frozen objects. However, the
[`no-state-mutation` ESLint rule](../linter#reducers-and-state-updates) catches a lot
more of these mistakes. Overall, using Kiss, you are fairly protected against accidental
state mutations.
