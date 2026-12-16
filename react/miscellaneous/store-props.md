---
sidebar_position: 7
---

# Store props and shutdown

Apps have long-lived things that are not state: intervals and timeouts, WebSockets,
`EventSource`s, `AbortController`s, Firebase `onSnapshot` listeners (which return an
unsubscribe function), RxJS subscriptions. To work with **timers and listeners**, follow these
guidelines:

* Don't put timers or listeners in the store state. They produce state changes, but they are
  not state themselves. The lint rule `non-state-object-in-state` reports them there.

* Don't send timers or listeners down to components. Don't create, subscribe to, or
  unsubscribe from them inside components.

* Create actions to start and stop them, and keep them in the store **props**.

The props are a map that belongs to the store, where actions can put these things, read
them, and close them. Since they belong to the store, each test (or each request, in
server-side rendering) has its own, and they can all be closed at once: when the app finishes,
on logout, or at the end of each test.

## Example

Suppose you want to listen to changes of the user document in Firestore. Create one action to
start listening, and another to stop. The listener's callback dispatches an action, which puts
the data into the state. Components that use that part of the state update automatically:

```tsx
class StartListeningToUser extends Action {
  constructor(readonly userId: string) { super(); }

  reduce() {
    const unsubscribe = onSnapshot(doc(db, 'users', this.userId), (snapshot) => {
      this.dispatch(new SetUser(snapshot.data() as User));
    });
    this.setProp('userListener', unsubscribe, { dispose: (unsubscribe) => unsubscribe() });
    return null;
  }
}

class StopListeningToUser extends Action {
  reduce() {
    this.disposeProp('userListener');
    return null;
  }
}
```

When to dispatch these actions depends on how long the listener should live:

* To listen while a user is signed in, start the listener when the user signs in.
  Kiss stops it on [logout](#logout).

* If it should run only while a screen is open, start it when the screen mounts, and stop it
  when it unmounts, with [`useStoreEffect`](../basics/hooks-to-dispatch-actions#dispatching-when-the-component-mounts):

  ```tsx
  function UserScreen({ userId }: { userId: string }) {
    useStoreEffect({
      onMount: (store) => store.dispatch(new StartListeningToUser(userId)),
      onUnmount: (store) => store.dispatch(new StopListeningToUser()),
    });
    ...
  }
  ```

* If it should run only when some action needs it, that action can dispatch the start and
  stop actions.

## Setting and disposing a prop

The same works for timers. Here, an interval that dispatches a `Tick` action every second:

```tsx
class StartClock extends Action {
  reduce() {
    const interval = setInterval(() => this.dispatch(new Tick()), 1000);
    this.setProp('clock', interval, { dispose: clearInterval });
    return null;
  }
}

class StopClock extends Action {
  reduce() {
    this.disposeProp('clock');
    return null;
  }
}
```

`setProp(key, value, options?)` sets the prop. The key can be any value. Keys are compared by
identity, like the keys of a `Map`: equal strings are the same key, but two different objects
are not.

`disposeProp(key)` disposes the value, and removes the prop. It does nothing if there is no
prop with that key.

These methods are also available on the store, as `store.setProp()` and `store.disposeProp()`,
together with:

* `prop(key)` returns the prop, or `undefined` if there is none. Give it the type of the
  value: `this.prop<number>('clock')`. Reading the prop doesn't dispose it.
* `props` lists all the props, with their keys and values, in the order they were set. It's a
  read-only map, useful in tests.
* `disposeProps(predicate?)` disposes many props at once, as explained below.

## How a prop is disposed

When a prop is disposed, Kiss closes its value. In order:

1. The `dispose` option given to `setProp`, if any. It gets the value.
2. The value's `[Symbol.asyncDispose]()` or `[Symbol.dispose]()` method (TC39 explicit resource
   management, the one TypeScript's `using` uses).
3. An `AbortController` is aborted.
4. A `WebSocket`, `EventSource`, `BroadcastChannel` or `MessagePort` is closed, and a `Worker`
   is terminated.
5. An object with an `unsubscribe()` method, like an RxJS subscription, is unsubscribed.
6. Otherwise, the value can't be disposed, and it's only removed from the props.

Some things to note:

* **Timers need the `dispose` option.** In browsers, `setTimeout` and `setInterval` return
  numbers, which can't be told apart from other numbers. Use `{ dispose: clearInterval }` or
  `{ dispose: clearTimeout }`.
* **Functions are not called automatically.** An unsubscribe function looks the same as a
  callback kept in a prop. Use `{ dispose: (unsubscribe) => unsubscribe() }`.
* **Promises can't be cancelled.** They're only removed. Keep an `AbortController` in a prop to
  cancel the work.
* **Setting a prop again disposes the previous value.** If `StartClock` is dispatched twice,
  the first interval is cleared when the second one replaces it, so it doesn't leak. Setting
  the same value again only updates its `dispose` option.
* **A disposal that fails doesn't stop the others.** If the `dispose` throws, or returns a
  promise that rejects, the error is given to the `errorObserver` (with a `null` action), or
  logged if there is none. The other props are still disposed.
* **The `dispose` option can be async.** `disposeProp` and `disposeProps` don't wait for it,
  but `store.shutdown()` and [`store.reset()`](./reset) do.

## Disposing many props

`disposeProps()` disposes all the props, and removes them. With a predicate, it disposes only
the props the predicate selects, and keeps the others:

```tsx
// Disposes all props.
store.disposeProps();

// Disposes only the props whose key starts with 'user'.
store.disposeProps((key, value) => String(key).startsWith('user'));
```

The props are disposed in the order they were set.

## Logout

[`store.reset()`](./reset) removes all props and waits for cleanup. In the Firestore
example above, Kiss calls the unsubscribe function you registered with `setProp`.

Keep services that should survive logout in [dependencies](./dependency-injection).

## Shutting down the store

Call `await store.shutdown()` when you are done with the store. For example, shut down
the store at the end of each test or after each [server request](./server-side-rendering#one-store-per-request).

```tsx
afterEach(() => store.shutdown());
```

`store.isShutdown` becomes true immediately. You can't restart the store.

Kiss stops accepting actions, cancels timers and waits, and discards queued actions.
Actions already running can finish their external work, but Kiss ignores their results
and skips `after()` if it hasn't started.

If your app uses a [persistor](./persistor), shutdown waits for any write in
progress. If the persistor is ready and you haven't paused it, Kiss then saves
any remaining changes immediately, even if the throttle interval hasn't elapsed.

```ts
await store.shutdown();
```

To keep the last saved state and discard pending changes, use the following
option. Kiss still waits for a write that has already started.

```ts
await store.shutdown({ persist: false });
```

The first call decides whether to save. Repeated calls return the same promise.
After the save attempt, Kiss removes all props and waits for their cleanup
before closing the dependencies and then the configuration. If saving or cleanup
fails, Kiss reports the error and continues. The promise resolves even if the save fails.

Don't call `store.shutdown()` just because the app goes into the background (on mobile) 
or the user switches tabs (on the web). The store may still be needed.

For details on when to save the state and when to shut down the store, see
[Web](./persistor#web) and [React Native](./persistor#react-native).

The store also implements `[Symbol.dispose]` and `[Symbol.asyncDispose]`, so you can use
TypeScript's explicit resource management, which disposes the store at the end of the block:

```tsx
test('Selecting an item', async () => {
  await using store = createStore<State>({ initialState: State.initialState });

  await store.dispatchAndWait(new SelectItem(2));
  expect(store.state.selectedItem).toBe(2);
});
```

## Summary

1. Put timers and listeners in the store props, with `setProp`, never in the state.
2. Create actions to start and stop them. The stop action calls `disposeProp`.
3. The timer or listener callback should dispatch actions to put the data into the state.
4. Give `setProp` a `dispose` option for timers and functions. Other things, like an
   `AbortController` or a `WebSocket`, Kiss knows how to close.
5. Call `store.shutdown()` when the app finishes, and at the end of each test.

See also [dependency injection](./dependency-injection), for the services the actions use
(API clients, repositories, etc), which are injected into the store and disposed with it.
