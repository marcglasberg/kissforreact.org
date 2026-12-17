---
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Persistor

The **persistor** allows you to save the store's state on the local device.

- On the **web**, it allows the user to reload the page,
  or close the browser and reopen it later, without losing the previous state.

- In **React Native**, it allows the user to kill the app and reopen it later,
  without losing the previous state.

## Setup

You must set up your persistor when you create the store:

```tsx          
const store = createStore<State>({  
  initialState: ...  
  persistor: persistor, // Here!
});        
```

Don't read the saved state yourself. Kiss reads it for you, once, when the store is
created.
Reading takes some time, so the store starts with the `initialState`, and then the saved
state
replaces it as soon as it's loaded.

## Waiting for the store to be ready

Reading the saved state from the local device is usually very fast, especially for small
states. In most apps, you can simply **wait for the store to be ready before rendering
your app**.

Note you can't change the state before the saved state is loaded, because it would
overwrite your changes. For this reason, dispatching an action before the store is ready
throws a `StoreException`. Use `await store.ready()` to wait until the store has loaded
the
saved state, and only then dispatch the actions that start your app and render it.
For example, in React on the web:

```tsx
const store = createStore<State>({
  initialState: State.initialState,
  persistor: persistor,
});

await store.ready();
store.dispatch(new InitAppAction());

createRoot(document.getElementById('root')!).render(
  <StoreProvider store={store}>
    <App />
  </StoreProvider>
);
```

This way, none of your components need to check if the store is ready.

A few things to know about `store.ready()`:

* It never fails. If reading the saved state fails, Kiss waits for
  [recovery](#recovering-the-saved-state). If recovery fails, Kiss reports the
  error and the store keeps the initial state.

* You can call it as many times as you want, from different places.
  It doesn't read the saved state again.

* If the store has no persistor, it's ready right away.

## useIsStoreReady

If you expect the saved state to take a long time to load
and you want to show a splash screen while you wait,
you can **render right away** and use the `useIsStoreReady` hook instead.
It returns `false` while the saved state is loading, and `true` after that.
The component re-renders when the store becomes ready.

Use `store.ready().then(...)` right after creating the store. This way, only the
dispatch of `InitAppAction` waits for the store to be ready:

```tsx
const store = createStore<State>({
  initialState: State.initialState,
  persistor: persistor,
});

store.ready().then(() => store.dispatch(new InitAppAction()));

createRoot(document.getElementById('root')!).render(
  <StoreProvider store={store}>
    <App />
  </StoreProvider>
);
```

In the UI, you only need to check once, in `App`, just inside the `StoreProvider`:

```tsx
function App() {
  const isReady = useIsStoreReady();
  if (!isReady) return <SplashScreen />;

  return <AppNavigator />;
}
```

If you want to show parts of your app right away instead of showing a splash screen, your
UI can use the `initialState` while the saved state loads. For example, if some
information is missing from the initial state, the UI can show a loading indicator in its
place. A todo list could show "Loading..." instead of "No todos". You can also use
`useIsStoreReady` to disable the buttons that dispatch actions, since dispatching before
the store is ready throws.

> Note: If the store has no persistor, `useIsStoreReady` is always `true`.

Now, let's see how to implement your own persistor,
and then how to use the simplified `ClassPersistor` that comes out of the box with Kiss.

## Implementation

All a persistor needs to do is to extend the abstract `Persistor` class.
This class is shown below, with its three functions that must be
implemented: `readState`, `deleteState` and `persistDifference`.
You may also override `recoverState`, `saveInitialState`, `throttle` and `wrapError`.

Read the comments in the code below to understand what each function should do.

```tsx
export abstract class Persistor<St> {
 
  // The `readState` function should load the saved state from storage.
  // It will be called only once per run, when the store is created
  // at app startup.
  //
  // - If the state is not yet saved (first app run), `readState`  
  //   should return `null`.
  //  
  // - If the saved state is valid, `readState` should return the 
  //   saved state.
  //
  // - If the saved state is corrupted but can be fixed, `readState`   
  //   should save the fixed state and then return it.
  //
  // If `readState` throws at startup, Kiss calls `recoverState(error)`.
  // Returning `null` from `readState` skips recovery.
  abstract readState(): Promise<St | null>;

  // Return the recovered state and Kiss will save it for you.
  // If you return null or throw, Kiss tries to delete the saved state
  // and save the initial state.
  async recoverState(error: any): Promise<St | null> {
    return null;
  }

  // The `deleteState` function should delete the saved state from storage.
  abstract deleteState(): Promise<void>;

  // The `persistDifference` function should save the new state to storage
  // and return a `Promise` that resolves only after the state is saved.
  //
  // This new state is provided to the function as a parameter 
  // called `newState`. For simpler apps where your state is small, 
  // you can simply persist the whole `newState` every time. 
  //
  // But for larger apps, you may compare it with the last persisted state, 
  // and persist only the difference between them. The last persisted state 
  // is provided to the function as a parameter called `lastPersistedState`. 
  // It may be `null` if there is no persisted state yet (first app run).  
  //
  // If this function throws an error, the `newState` is NOT considered 
  // persisted. See "Persistence errors" below.
  abstract persistDifference(
    lastPersistedState: St | null,
    newState: St
  ): Promise<void>;

  // The `saveInitialState` function should save the given `state` to storage,
  // replacing any previously saved state.
  // By default, it calls `persistDifference(null, state)`.
  saveInitialState(state: St): Promise<void> {
    return this.persistDifference(null, state);
  }

  // The default throttle is 2 seconds (2000 milliseconds). 
  // Return `null` to turn off the throttle.   
  get throttle(): number | null {
    return 2000; 
  }

  // Processes the errors thrown by `persistDifference`. 
  // Return the error, a different error, or `null` to ignore it.
  // See "Persistence errors" below.
  wrapError(error: any): any {
    return error;
  }

  // Reports an error without throwing it. See "Persistence errors" below.
  addError(error: any): void { ... }
}
```

Kiss will call these functions at the right time, so you don't need to worry about it:

* When the app opens, Kiss will call `readState()` to get the last state that was
  persisted.

* If there is no persisted state yet (the first time the app is opened), the
  `saveInitialState()` function will be called to persist the initial state.

* If `readState()` throws at startup, Kiss calls `recoverState(error)`. If it returns
  a state, Kiss calls `saveInitialState()` with that state. Only if recovery fails
  does Kiss call `deleteState()` and then `saveInitialState()` with the initial state.

* In case the persisted state read with `readState()` is valid, this will become the
  current store state. At this point, `store.ready()` resolves (it also resolves in the
  other cases above, after the initial state is saved).

* From this moment on, every time the state changes, Kiss will schedule a call to
  the `persistDifference()` function. This function will not be called more than once
  every
  2 seconds, which is the default throttle interval. You can change it by overriding the
  `throttle` property (return `null` or zero if you want no throttle, and the state will
  save as soon as it changes).

* In the unlikely case the `persistDifference()` function itself takes more than 2 seconds
  to execute, the next call will be scheduled only after the current one finishes.

* The `persistDifference()` function receives the last persisted state and the current new
  state. The simplest way to implement this function is to ignore the `lastPersistedState`
  parameter, and persist the whole `newState` every time. This is fine for small states,
  but for larger states you can compare the two states and persist only the difference
  between them.

## Saving immediately

To save pending changes immediately, use `store.persist()`. It bypasses the
throttle without dispatching an action. If the next step depends on the write
finishing, use `await`:

```ts
await store.persist();
```

If a write is already in progress, Kiss waits for it and saves the latest state
if it changed in the meantime. Automatic saves continue as usual. If the store
is still loading, `persist()` waits for it to be ready. It does nothing if there's
no persistor, persistence is paused, the store is shut down or nothing needs saving.

The promise resolves even if saving fails. Kiss reports the error as described
in [Persistence errors](#persistence-errors).

Use `store.dispatch(new PersistAction())` if you specifically want the save request
to go through the action system, for example so your `actionObserver` can log it.
Note `await store.dispatchAndWait(new PersistAction())` waits only for the action. To wait for the write itself, use `await store.persist()`.

## Persistence errors

Saving the state may fail. For example, the disk may be full, or the storage may not be
available. This is what happens:

* If `persistDifference()` throws an error, the state it was trying to save is **not**
  considered saved. Kiss doesn't retry the save by itself, but the next time the state
  changes, `persistDifference()` is called again with the newest state. Its
  `lastPersistedState` parameter will be the last state that was **really** saved, so
  persistors that save only the difference keep working.

* The error is first given to the persistor's `wrapError()` function, which you can
  override. You can return the error unchanged, return a different error, or return `null`
  to ignore it. For example, you can turn storage errors into a `UserException`, so that
  the user is told about them:

  ```ts
  wrapError(error: any) {
    return (error instanceof StorageError)
      ? new UserException('Could not save your data.', { hardCause: error })
      : error;
  }
  ```

* Then, the error is given to the store's
  [errorObserver](../advanced-actions/errors-thrown-by-actions#error-observer),
  with a `null` action. It returns the error to use: the same error, a different error,
  or `null` to ignore it. If you didn't define an `errorObserver`, the error is used
  unaltered.

* Finally, if the error is a `UserException`, it's shown to the user, just like a
  `UserException` thrown by an action. Any other error is thrown as an **unhandled promise
  rejection**, since there is no `dispatch` call to throw it to.
  If you don't want that, return `null` from the `errorObserver`
  (for example, after logging the error).

### Recovering the saved state

If `readState()` throws at startup, Kiss calls `recoverState(error)` once with
the original error. Override it to repair the data or restore a backup. For example,
if your persistor has a `readBackup()` method that returns a state or `null`:

```ts
async recoverState(error: any): Promise<State | null> {
  const backup = await this.readBackup();
  if (backup !== null) {
    this.addError(new UserException('Restored your backup.', { hardCause: error }));
  }
  return backup;
}
```

Kiss saves the recovered state with `saveInitialState()` before `store.ready()`
resolves. If saving fails, the store still uses the recovered state, reports the
save error and saves the whole state on the next change.

After a successful recovery, Kiss logs the read error but doesn't send it to the
`errorObserver`. The call to `addError()` above is optional. Use it if you want
to tell the user about the recovery.

If `recoverState()` returns `null` (the default) or throws, Kiss reports the read
error and any recovery error. **As a last resort**, Kiss tries to delete the saved
state and save the initial state. Errors reported at startup go to the `errorObserver`
with a `null` action and skip `wrapError()`.

You can still use `try/catch` inside `readState()` to handle errors yourself.
If you return a state, Kiss assumes you've already saved it. If you return `null`,
Kiss skips recovery and saves the initial state.
See [State migrations](./state-migrations).

Errors added with `addError()` are treated like the errors above,
but they don't go through `wrapError()`.

## Write your own persistor

You can write your own persistor for your app and call it, say, `AppPersistor`.
You can decide to save only what changed,
store parts of the state separately or use a local database.

You should also decide how to [migrate older data](./state-migrations),
restore a backup or protect offline changes that haven't reached the server.

Kiss provides a built-in [Serializer](./serializer) that you can use when
creating your own persistor. It makes it straightforward to save and restore class
instances.

### Minification

When you build your app for production, your build tools may shorten JavaScript
class names. This is called **minification**. For example, `TodoItem` might
become `e` in one version of your app and `a` in the next. Another class
might now use `e`. If the app saved an object under `e`, the next version
could restore it as the wrong class or fail to restore it at all.

The provided `Serializer` saves a **stable name** with each object so it can restore
the correct class. Stable names are optional but strongly recommended. Without one,
`Serializer` uses the JavaScript class name.

Set it with `typeName`:

```ts
class TodoItem {
  static readonly typeName = 'TodoItem';

  constructor(readonly text: string) {}
}
```

If your project uses decorators, you can give the class the same name with
`@stateClass('TodoItem')`. You can then omit the static field.

```ts
import { stateClass } from 'kiss-for-react';

@stateClass('TodoItem')
class TodoItem {
  constructor(readonly text: string) {}
}
```

If you specify the name in both `@stateClass` and `typeName`, the names must match.
There's no need to specify both.

If you rename a class, keep its serialized name.
For example, if you rename `TodoItem` to `Task`, do it like this:

```ts
@stateClass('TodoItem') // Old serialized name
class Task { ... } // New class name
```

Note each subclass needs its own name.

To catch missing names before you run the app, add
`'kiss-for-react/missing-type-name': 'warn'` to your ESLint `rules`.
This rule is off by default. It checks the state classes it can detect
and reports conflicting names in `typeName` and `@stateClass`.

## ClassPersistor

Kiss comes with `ClassPersistor`, a simple implementation of `Persistor`.
It serializes your entire application state into a single JSON string.

You can use it in production for apps with simple storage needs.
It also serves as an example of how to implement your own persistor.

To use `ClassPersistor`, provide the following:

* `loadSerialized`: a function that returns the serialized state.
* `saveSerialized`: a function that saves the serialized state.
* `deleteSerialized`: a function that deletes the serialized state.
* `classesToSerialize`: all the custom classes in your state. Each needs its own
  [stable name](#minification).

In more detail, here's the `ClassPersistor` constructor signature:

```tsx
constructor(

  // Returns the serialized state.
  // It should return a Promise that resolves to the saved serialized 
  // state, or to null if the state is not yet persisted.
  public loadSerialized: () => Promise<string | null>,
    
  // Saves the given serialized state. 
  // It should return a Promise that resolves when the state is saved.    
  public saveSerialized: (serialized: string) => Promise<void>,
    
  // Deletes the serialized state. 
  // It should return a Promise that resolves when the state is deleted.
  public deleteSerialized: () => Promise<void>,
    
  // List here all the custom classes that are part of your state, directly 
  // or indirectly. Note: You don't need to list native JavaScript classes. 
  public readonly classesToSerialize: readonly ClassOrEnum[]
)
```

<br></br>

Here is the simplest possible persistor declaration that uses the `ClassPersistor`.
It uses `window.localStorage` for React web, and `AsyncStorage` for React Native:

<Tabs>
<TabItem value="rw" label="React">

```tsx 
let persistor = new ClassPersistor<State>(

  // loadSerialized
  async () => window.localStorage.getItem('state'),
  
  // saveSerialized
  async (serialized: string) => window.localStorage.setItem('state', serialized),
  
  // deleteSerialized
  async () => window.localStorage.removeItem('state'),
  
  // classesToSerialize
  []
);
```

</TabItem>
<TabItem value="rn" label="React Native">

```tsx
let persistor = new ClassPersistor<State>(

  // loadSerialized
  async () => await AsyncStorage.getItem('state'),
  
  // saveSerialized
  async (serialized) => await AsyncStorage.setItem('state', serialized),
  
  // deleteSerialized
  async () => await AsyncStorage.removeItem('state'),
  
  // classesToSerialize
  [] 
);
```

</TabItem>
</Tabs>

For example, consider the _Todo List_ app shown below,
which was created in our [tutorial](../category/tutorial).
Its state contains instances of three custom classes. List all three in
`classesToSerialize`:

```tsx
// classesToSerialize
[State, TodoList, TodoItem]
```

You don't need to list TypeScript enums. The `Serializer` saves each enum member's
string or numeric value. For example, `Filter.showActive` is saved as `"Showing ACTIVE"`.

Each `ClassPersistor` has its own [serializer](./serializer). Before creating the
store, include any previously global state classes in `classesToSerialize` or call
`classPersistor.serializer.registerClasses([TodoItem])`. A missing class can
trigger the default recovery behavior and delete the saved state.

Try adding some items to the todo list below and reloading the page.
This example sets `throttle` to `null` so each change is written to `localStorage`
immediately. With the default two-second throttle, reloading before a pending
write starts can lose the latest changes. Reloading doesn't call `store.shutdown()`
automatically. See [Web](#web) for how to handle this.

<KissExample name="todo-persistence" />

When you create a `ClassPersistor`, it throws a `StoreException` if a custom class
in `classesToSerialize` has a missing or empty serialized name, or if two different
classes use the same name. It also rejects names starting with `@`, which are
reserved for built-in types such as `@Map` and `@undefined`.

If deserialization fails, `ClassPersistor` inherits the default recovery behavior.
To repair the data or restore a backup, extend `ClassPersistor` and override
[`recoverState(error)`](#recovering-the-saved-state).

## Events

[Events](../basics/events) (`Evt` and `EvtState`) must not fire when the app restarts: an
old "scroll to top" from the previous session would fire as soon as the component mounts.
The [Serializer](./serializer) saves events as spent, without their value, and restores
them as `Evt.spent()` and `EvtState.spent()`. Since `ClassPersistor` uses the `Serializer`
internally, you don't need to list `Evt` and `EvtState` in `classesToSerialize`.

If you write your own persistor using the `Serializer`, this also happens automatically.
If you use a different serialization mechanism, omit events when saving or restore them
as spent. A restored event is a new object the store has never seen, so if it's not
spent, it fires.

## App lifecycle

Register the listener for your platform once, where you create the store.
Kiss doesn't install these listeners for you.

### Web

When the user reloads the page, closes the tab or navigates away, the browser
can send a [`pagehide` event](https://developer.mozilla.org/en-US/docs/Web/API/Window/pagehide_event).
Switching tabs doesn't trigger this event, so automatic saves continue as usual.

If `event.persisted` is `true`, the browser may keep the entire page in its
[back/forward cache](https://web.dev/articles/bfcache), including the JavaScript
state and the store. Save pending changes and keep the store open so the
user can return with the Back button. Otherwise, the page is being discarded
and you can shut down the store.

```ts
function onPageHide(event: PageTransitionEvent) {
  if (event.persisted) {
    void store.persist();
  } else {
    void store.shutdown();
  }
}

window.addEventListener('pagehide', onPageHide);
```

If you shut down the store while the page is still open, remove the listener
with `window.removeEventListener('pagehide', onPageHide)`.

The browser may skip `pagehide`, especially on mobile, and it doesn't wait for
asynchronous writes to finish. Save important changes as they happen.

### React Native

Use [`AppState`](https://reactnative.dev/docs/appstate) to save pending changes
when the app enters the **background**, for example when the user goes to the
home screen. The system may terminate the app without another notification.

If this listener alone controls when automatic saves pause and resume, use
`persistAndPausePersistor()` to save without waiting for the throttle and
`resumePersistor()` when the app becomes **active** again. On iOS, `inactive`
can be temporary, for example during an incoming call. This example ignores it.

```ts
import { AppState, type AppStateStatus } from 'react-native';

let pausedForBackground = false;

function onAppStateChange(state: AppStateStatus) {
  if (state === 'background' && !pausedForBackground) {
    pausedForBackground = true;
    void store.persistAndPausePersistor();
  } else if (state === 'active' && pausedForBackground) {
    pausedForBackground = false;
    store.resumePersistor();
  }
}

const subscription = AppState.addEventListener('change', onAppStateChange);
if (AppState.currentState === 'background') onAppStateChange('background');
```

To pause automatic saves without requesting a write, use `store.pausePersistor()`.
Changes made while persistence is paused stay in memory until persistence
resumes. If the app needs to keep saving in the background, or other code
controls when persistence is paused, call `store.persist()` on entering the
background and omit the pause and resume calls.

If you have a chance to run code **before termination** and are done with
the store, remove the listener and [shut down the store](./store-props#shutting-down-the-store):

```ts
subscription.remove();
await store.shutdown();
```

Shutdown waits for any write in progress. If the persistor is ready and active, it saves
pending changes without waiting for the throttle. If persistence is paused,
shutdown leaves it paused. This also prevents saving the previous user's state
during a reset or after a failed reset.

If the final save fails, Kiss reports the error to the error observer and
continues closing the store. The shutdown promise still resolves. The app
needs enough time to finish the save before the process ends.

## Server-side rendering

The persistor saves the state on the local device, and the server has no access to that.
So, in a server-rendered app, the persistor goes in the store the components use, in the
browser only, and it's for **client-only state** (preferences, filters, drafts), not for
the data the server loads. The server HTML shows the server value, and the persisted value
appears after hydration. The store that loads the data on the server (created with
`server: true`) refuses a persistor. See
[The persistor and server-side rendering](./server-side-rendering#the-persistor-and-server-side-rendering)
for how the two renders work, and what to do when the server needs per-user information.

## Log out

On [logout](./reset), `store.reset()` waits for any write in progress, deletes the
saved state and saves the new initial state. If reset fails during cleanup or saving,
persistence stays paused.

## Manually accessing the persistor

The functions below are probably only useful for **testing** the persistence of your app.
Only use them in production if you know exactly what you're doing,
and you have a very good reason to do so.

As explained above, when you create the persistor you add it to the store:

```tsx          
const store = createStore<State>({  
  initialState: ...  
  persistor: persistor, 
});        
```

`store.persistor` returns the persistor you supplied, or `undefined` if you omitted it.
You should **not** call its persistence functions directly.

Since Kiss is managing the persistor, calling the persistor functions directly
may disrupt the delicate process of keeping track of state changes.

However, you can still use the persistor **indirectly** through the store:

* `saveInitialStateInPersistence(initialState)` asks the Persistor to save the
  given `initialState` on the local device.

* `readStateFromPersistence()` asks the Persistor to read the state from the local device.
  If you use this function, you **must** put this state into the store yourself.
  Kiss will assume that's the case, and will not work properly otherwise.

* `deleteStateFromPersistence()` asks the Persistor to delete the saved state from the
  local device.

* `getLastPersistedStateFromPersistor()` gets the last state that was saved by the
  Persistor.

If a save is running, the first three wait for it to finish first. Otherwise, the save
could
finish later and overwrite what they did. State changes made while they run are saved
after
they finish.
