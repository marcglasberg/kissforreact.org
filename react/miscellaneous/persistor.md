---
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Persistor

The **persistor** allows you to save the store's state to the local device disk.

- In the **web**, it allows the user to reload the page,
  or close the browser and reopen it later, without losing the previous state.

- In **React Native**, it allows the user to kill the app and reopen it later,
  without losing the previous state.

## Setup

You must set up your persistor during the store creation:

```tsx          
const store = createStore<State>({  
  initialState: ...  
  persistor: persistor, // Here!
});        
```

Don't read the saved state yourself. Kiss reads it for you, once, when the store is created.
Reading takes some time, so the store starts with the `initialState`, and then the saved state
replaces it as soon as it's loaded.

## Waiting for the store to be ready

Your UI can use the `initialState` while the saved state loads.
For example, if some information is missing from the initial state,
the UI can show a loading indicator in its place.

However, **you can't change the state before the saved state is loaded**, because it would
overwrite your changes. For this reason, dispatching an action before the store is ready
throws a `StoreException`. Use `await store.ready()` to wait until the store has loaded the
saved state, and only then dispatch the actions that start your app:

```tsx
const store = createStore<State>({
  initialState: State.initialState,
  persistor: persistor,
});

await store.ready();
store.dispatch(new InitAppAction());
```

A few things to know about `store.ready()`:

* It never fails. If reading the saved state fails, the error is reported
  (see [Persistence errors](#persistence-errors)) and the store keeps the initial state.

* You can call it as many times as you want, from different places.
  It doesn't read the saved state again.

* If the store has no persistor, it's ready right away.

* In the future, other things the store needs to do at startup may also be waited for here.

## useIsStoreReady

In your components, use the `useIsStoreReady` hook to know if the store is ready.
It returns `false` while the saved state is loading, and `true` after that.
The component re-renders when the store becomes ready.

Use it to show a loading state, and to disable the buttons that dispatch actions,
since dispatching before the store is ready throws:

```tsx
function TodoList() {
  const isReady = useIsStoreReady();
  const items = useSelect((state: State) => state.todoList.items);

  // Before the store is ready, the list is empty. Show it's loading, instead of "No todos".
  if (!isReady) return <CircularProgress />;
  ...
}

function AddRandomTodoButton() {
  const isReady = useIsStoreReady();
  const dispatch = useDispatch();

  return (
    <Button disabled={!isReady} onClick={() => dispatch(new AddRandomTodoAction())}>
      Add Random Todo
    </Button>
  );
}
```

You don't always need it. Sometimes the initial state already tells you the app is still
loading. But note that when there is no saved state yet (for example, the first time the app
runs), the store stays with the initial state even after it's ready. Only `useIsStoreReady`
can tell these two cases apart.

If the store has no persistor, `useIsStoreReady` is always `true`.

Let's first see how to implement your own persistor,
and then let's see how to use the `ClassPersistor` that comes out of the box with Kiss.

## Implementation

All a persistor needs to do is to extend the abstract `Persistor` class.
This class is shown below, with its three functions that must be
implemented: `readState`, `deleteState` and `persistDifference`.
You may also override `saveInitialState`, `throttle` and `wrapError`.

Read the comments in the code below to understand what each function should do.

```tsx
export abstract class Persistor<St> {
 
  // Function `readState` should read/load the saved state from the 
  // persistence. It will be called only once per run, when the app  
  // starts, during the store creation.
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
  // - If the saved state is corrupted and cannot be fixed, or some  
  //   other serious error occurs while reading the state, `readState`   
  //   should thrown an error, with an appropriate error message.
  //
  // Note: If an error is thrown by `readState`, Kiss will log  
  // it with `Store.log()`, and give it to the store's `errorObserver` 
  // (with a `null` action). The saved state is then deleted, and the
  // initial-state is saved instead.
  abstract readState(): Promise<St | null>;

  // Function `deleteState` should delete/remove the saved state from 
  // the persistence.    
  abstract deleteState(): Promise<void>;

  // Function `persistDifference` should save the new state to the 
  // persistence, and return a `Promise` that completes only after 
  // it is persisted.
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

  // Function `saveInitialState` should save the given `state` to the 
  // persistence, replacing any previous state that was saved.  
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

* When the app opens, Kiss will call `readState()` to get the last state that was persisted.

* In case there is no persisted, state yet (first time the app is opened), the `saveInitialState()`
  function will be called to persist the initial state.

* In case there is a persisted state, but it's corrupted (reading the state fails with an error),
  then `deleteState()` will be called first to delete the corrupted state,
  and then `saveInitialState()` will be called to persist the initial state.

* In case the persisted state read with `readState()` is valid, this will become the current store
  state. At this point, `store.ready()` resolves (it also resolves in the other cases above,
  after the initial state is saved).

* From this moment on, every time the state changes, Kiss will schedule a call to
  the `persistDifference()` function. This function will not be called more than once each 2
  seconds, which is the default throttle interval. You can change it by overriding the `throttle`
  property (return `null` or zero if you want no throttle, and the state will save as soon as it changes).

* In the unlikely case the `persistDifference()` function itself takes more than 2 seconds to
  execute, the next call will be scheduled only after the current one finishes.

* The `persistDifference()` function receives the last persisted state and the current new state.
  The simplest way to implement this function is to ignore the `lastPersistedState` parameter,
  and persist the whole `newState` every time. This is fine for small states, but for larger
  states you can compare the two states and persist only the difference between them.

* Even if you have a non-zero throttle period, sometimes you may want to save the state immediately,
  for some reason. You can do that by dispatching the built-in `PersistAction`
  with `dispatch(new PersistAction());`. This will ignore the throttle period and
  call `persistDifference()` right away to save the current state. If a save is running,
  the state is saved as soon as it finishes, still ignoring the throttle period.

## Persistence errors

Saving the state may fail. For example, the disk may be full, or the storage may not be
available. This is what happens:

* If `persistDifference()` throws an error, the state it was trying to save is **not**
  considered saved. Kiss doesn't retry the save by itself, but the next time the state changes,
  `persistDifference()` is called again with the newest state. Its `lastPersistedState`
  parameter will be the last state that was **really** saved, so persistors that save only the
  difference keep working.

* The error is first given to the persistor's `wrapError()` function, which you can override.
  You can return the error unchanged, return a different error, or return `null` to ignore it.
  For example, you can turn storage errors into a `UserException`, so that the user is told
  about them:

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
  or `null` to ignore it. If you didn't define an `errorObserver`, the error is used unaltered.

* Finally, if the error is a `UserException`, it's shown to the user, just like a
  `UserException` thrown by an action. Any other error is thrown as an
  **unhandled promise rejection**, since there is no `dispatch` call to throw it to.
  If you don't want that, return `null` from the `errorObserver`
  (for example, after logging the error).

Errors thrown by `readState()` when the app starts, and by the `deleteState()` and
`saveInitialState()` that follow it, are logged with `Store.log()`. They don't go through
`wrapError()`, but then they go to the `errorObserver` and are treated the same way.

Sometimes your persistor can deal with a problem by itself, but you still want to let
the user know about it. In this case, don't throw. Instead, report the error with `addError()`.
For example, if the saved state is corrupted and you reset it:

```ts
async readState(): Promise<State | null> {
  try {
    return await this.read();
  } catch (error) {
    await this.deleteState();
    this.addError(new UserException('Could not read your data, so it was reset.'));
    return null;
  }
}
```

Errors added with `addError()` are treated like the errors above,
but they don't go through `wrapError()`.

## ClassPersistor

Kiss comes out of the box with the `ClassPersistor` that implements the `Persistor`
interface. It supports serializing ES6 classes out of the box,
and it will persist the whole state of your application.

To use it, you must provide these function:

* `loadSerialized`: a function that returns the serialized state.
* `saveSerialized`: a function that saves the serialized state.
* `deleteSerialized`: a function that deletes the serialized state.
* `classesToSerialize`: all the custom classes in your state. Each needs its own
  [stable name](#class-names-and-minification).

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
  public classesToSerialize: Array<ClassOrEnum>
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

As explained, the `ClassPersistor` supports serializing ES6 classes.
However, you will need to list all class types in the `classesToSerialize` parameter above.

For example, consider the _Todo List_ app shown below,
which was created in our [tutorial](../category/tutorial).
It uses classes called `State`, `TodoList`, `TodoItem`, and `Filter` in its state.
This means that you must list them all in the `classesToSerialize` parameter of
the `ClassPersistor`:

```tsx
// classesToSerialize
[State, TodoList, TodoItem, Filter]
```

To see the persistence in action,
try adding some items to the todo list below, and then reload the page.
You should see those items surviving the reload.

<KissExample name="todo-persistence" view="preview" />

### Class names and minification

When you build your app for production, your build tools may shorten JavaScript
class names. This is called **minification**. For example, `TodoItem` might
become `e` in one version of your app and `a` in the next. Another class
might now use `e`. If the app saved an object under `e`, the next version
could restore it as the wrong class or fail to restore it at all.

`ClassPersistor` saves a **stable name** with each object so it can restore
the correct class. Each custom class in `classesToSerialize` needs its own
stable name, even if you disable minification. Set it with `typeName`:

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

`@stateClass` without a name only marks the class for the linter. In that case,
keep the static field. If you specify the name in both places, the names must match.

Keep the saved name when you rename a class. For example, if you rename
`TodoItem` to `Task`, keep `'TodoItem'` and list `Task` in `classesToSerialize`.

Each subclass needs its own name. When you create a `ClassPersistor`, it throws
a `StoreException` if a custom class has no name, the name is empty or starts
with `@`, or two classes use the same name.

To catch missing names before you run the app, add
`'kiss-for-react/missing-type-name': 'warn'` to your ESLint `rules`.
This rule is off by default. It checks the state classes it can detect
and reports conflicting names in `typeName` and `@stateClass`.
`ClassPersistor` checks for duplicate names when you create it.

See [Serializer](./serializer) to save and restore individual values yourself.

## Events

[Events](../basics/events) (`Evt` and `EvtState`) must not fire when the app restarts: an old
"scroll to top" from the previous session would fire as soon as the component mounts. So the
`ClassPersistor` saves events as spent, without their value, and restores them as `Evt.spent()`
(and `EvtState.spent()`). You don't need to list `Evt` and `EvtState` in `classesToSerialize`.

If you write your own persistor, do the same: don't save the events, or restore them as
`Evt.spent()`. A restored event is a new object that the store never saw, so if it's not spent,
it fires.

## App lifecycle

In mobile apps, you have to understand the app lifecycle to use the persistor correctly:

* Foreground: The app is active and running, and is visible to the user.
* Background: The app is running but is not visible to the user, usually because the user has
  switched to another app or returned to the home screen.
* Inactive: The app is transitioning between states, such as when an incoming call occurs, but the
  user has not yet decided whether to accept or reject the call.
* Terminated: The app was killed, and is not running. It can be explicitly terminated by the user
  or the system.

When the app goes into the **background**, call `await store.persistAndPausePersistor()`
to save pending changes without waiting for the throttle interval. Keep the store
open and call `store.resumePersistor()` when the app returns to the **foreground**.
If you only want to pause automatic saves, use `store.pausePersistor()`.

If the app gets a chance to run code **before termination** and you are done
with the store, [shut down the store](./store-props#shutting-down-the-store).

```ts
await store.shutdown();
```

Shutdown waits for any write in progress. If the persistor is ready and active,
Kiss saves the latest pending changes immediately, ignoring the throttle.
If you paused persistence, shutdown leaves it paused. This also prevents
shutdown from saving the previous user's state during a reset or after a failed reset.

Use `await store.shutdown({ persist: false })` to wait for a write in progress
without starting a new one. Neither form deletes the saved state.

If the final save fails, Kiss reports the error to the error observer and
continues closing the store. The shutdown promise still resolves. The app
needs enough time to finish the save before the process ends.

## Server-side rendering

The persistor saves the state on the local device, and the server has no access to that. So,
in a server-rendered app, the persistor goes in the store the components use, in the browser
only, and it's for **client-only state** (preferences, filters, drafts), not for the data the
server loads. The server HTML shows the server value, and the persisted value appears after
hydration. The store that loads the data on the server (created with `server: true`) refuses
a persistor. See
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

After this, you should **not** keep a reference to the persistor,
and should not call any of the persistor functions.

Since Kiss is managing the persistor, calling the persistor functions directly
may disrupt the delicate process of keeping track of state changes.

However, you can still use the persistor **indirectly** through the store:

* `saveInitialStateInPersistence(initialState)` asks the Persistor to save the
  given `initialState` to the local device disk.

* `readStateFromPersistence` asks the Persistor to read the state from the local device disk.
  If you use this function, you **must** yourself put this state into the store.
  Kiss will assume that's the case, and will not work properly otherwise.

* `deleteStateFromPersistence()` asks the Persistor to delete the saved state from the local
  device disk.

* `getLastPersistedStateFromPersistor()` gets the last state that was saved by the Persistor.

If a save is running, the first three wait for it to finish first. Otherwise, the save could
finish later and overwrite what they did. State changes made while they run are saved after
they finish.

