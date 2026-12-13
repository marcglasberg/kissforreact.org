---
sidebar_position: 4.25
---

# Logging out and switching accounts

Suppose Alice starts loading her orders, signs out, and hands the device to Bob.
Alice's request might finish after Bob signs in. Replacing the state alone would let the
old action put Alice's orders into Bob's state.

Use `store.reset()` to switch accounts in the **same store**. Kiss ignores results from
actions dispatched before the reset, removes all store props and replaces the saved state. This works
with or without a [persistor](./persistor).

## Write a logout action

First, sign the user out with your authentication service. Then call
`await this.store.reset(...)` and **return `null` immediately**.

```ts
import { KissAction } from 'kiss-for-react';

class LogoutAction extends KissAction<State> {
  async reduce() {
    await auth.signOut();

    await this.store.reset({
      initialState: State.initialState,
      resetAction: new GoToSignInAction(),
    });
    return null;
  }
}

class GoToSignInAction extends KissAction<State> {
  reduce() {
    navigation.replace('SignIn');
    return null;
  }
}
```

In this example, your app supplies `auth` and `navigation`. Pass two things to `store.reset()`.

* **`initialState`** is the state for a signed-out user. It must contain no data from
  the previous account.
* Kiss dispatches **`resetAction`** after the reset. Pass a new action each time. Here it opens
  the sign-in screen. If your app already shows that screen based on the state,
  the action can simply return `null`.

Why return `null` immediately? `store.reset()` blocks all earlier actions, including
`LogoutAction`, from reading the store or dispatching actions. Put any work that needs
the store after reset in `GoToSignInAction`.

## What happens during reset

1. Kiss pauses persistence and stops accepting new actions. It stops polling and
   retries, discards queued actions, and clears failures and pending error dialogs.
2. Kiss removes **all** [store props](./store-props#logout) and waits for their cleanup.
3. If you use a [persistor](./persistor), Kiss waits for any write in progress
   and deletes the old saved state.
4. Kiss sets the store's state to `initialState`. With a persistor, it also saves
   that state and resumes persistence.
5. Kiss dispatches `resetAction`.

`await store.reset(...)` waits for cleanup and saving. It returns as soon as Kiss
dispatches `resetAction`, even if that action still has async work to do.

The store keeps its [dependencies](./dependency-injection) and configuration.
If a service caches data for the current user, clear that cache when signing out.

## What happens to old actions

Alice's request can still finish after Bob signs in. Kiss ignores the result
or error, so Bob never sees Alice's orders. To cancel the request itself, you can
keep its `AbortController` in a store prop and pass its signal to the request.

* Kiss skips `after()` if it hasn't started. If an old action tries to use
  `this.dispatch()`, `this.state`, `this.store` or `this.prop()`, Kiss throws
  `ActionAbortedByStoreResetOrShutdownException`. This also happens after `store.shutdown()`.
  Use `error instanceof AbortDispatchException` to check for this and other dispatch aborts.
* Stop any listeners that call `store.dispatch()` directly. After reset, the store
  treats those calls as actions for the new user.
* Kiss stops counting old actions in `store.isWaiting()`, aborts pending
  [waits](./wait-for-condition) and cancels pending `dispatchWhen` calls.
  If you already called `dispatchAndWait()`, its promise still settles when that action finishes.

## Handle failures

Wait for `store.ready()` if the store is still loading saved data. While reset runs,
Kiss rejects new dispatches and a second reset with `StoreException`.

Catch reset errors where you dispatch `LogoutAction`. Once `store.reset()` aborts `LogoutAction`,
its `wrapError()` and `after()` can no longer handle those errors.

```ts
async function onSignOut() {
  try {
    await store.dispatchAndWait(new LogoutAction());
  } catch (error) {
    showSignOutError(error);
  }
}
```

Even a successful logout can give `LogoutAction` the status `isDispatchAborted`
because `store.reset()` also aborts the action that called it.

* **Sign-out fails.** If `auth.signOut()` throws, the example never calls `store.reset()`.
* **Cleanup, deletion or saving fails.** Kiss leaves persistence paused and skips
  `resetAction`. The store accepts actions again, but Kiss keeps any changes it
  already made. If deletion fails, the store still holds the old state. If saving
  fails, the store has the new state in memory but the old saved state is gone.
  Keep the old user's data hidden and resolve the error before another user signs in.
  You can retry `store.reset()` with a fresh action.
* **The new action fails.** Cleanup has already finished. Handle errors in
  `GoToSignInAction` like other [action errors](../advanced-actions/errors-thrown-by-actions).
  A synchronous error that escapes the action can also cause `store.reset()` to reject.
