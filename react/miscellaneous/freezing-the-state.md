---
sidebar_position: 10
---

# Freezing the state

State must be immutable.

Kiss checks whether your app is running in development mode.
If it is, Kiss automatically freezes the initial state and each new state the store
receives.
Kiss uses `Object.freeze()` to freeze nested objects and arrays recursively without
calling getters.

In strict mode, if you try to change a frozen field, JavaScript throws a `TypeError`.
This helps you and your AI agent catch accidental changes right where they happen.
Note JavaScript modules automatically run in strict mode, so most React apps already use
it.

```ts
// Throws a TypeError in strict mode
store.state.count++;
```

If your app is running in production or Kiss can't detect the environment,
Kiss does **not** freeze the state by default.
Kiss skips objects that are already frozen, which helps keep the performance cost low.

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

Kiss recursively freezes the keys and values of a `Map` and the elements of a `Set`.
However, JavaScript stores the entries of these collections in internal structures
that `Object.freeze()` cannot freeze.

As a result, methods like `map.set()`, `set.add()`, `delete()` and `clear()` still work
on frozen collections.

Always make a copy before modifying these collections.
