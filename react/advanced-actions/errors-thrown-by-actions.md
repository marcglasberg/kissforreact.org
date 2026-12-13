---
sidebar_position: 8
---

# Errors thrown by actions

When your action runs, it may encounter problems. Examples include:

* A bug in your code
* A network request fails
* A database operation fails
* A file is not found
* A user types an invalid value in a form
* A user tries to log in with an invalid password
* A user tries to delete a non-existing item

In Kiss, if your action encounters a problem, you are allowed to do the obvious thing
and simply **throw an error**. In this case, we say that the action "failed".

Kiss has special provisions for dealing with errors thrown by actions,
including observing errors, showing errors to users, and wrapping errors into more meaningful
descriptions.

## What happens
                
As previously discussed, your actions can implement the
functions [`before()`](before-and-after-the-reducer#before),
[`reduce()`](../basics/actions-and-reducers#the-reducer),
and [`after()`](before-and-after-the-reducer#after).
This is what happens if an action throws an error:

* **Before**: If an action throws an error in its `before()` function, the reducer will not be
  executed, will not return a new state, and the store's state will **not** be modified.

* **Reduce**: If an action throws an error in its `reduce()` function,
  the reducer will stop in its tracks before completing. It will not return a new state,
  and the store's state will **not** be modified.

* **After**: Kiss calls `after()` even if `before()` or `reduce()` throws.

:::tip

And if at any point you need to know if and how the action failed,
you can check its [action status](./action-status).

:::

<br></br>

Suppose a user taps **Send** in a group chat. The app dispatches `SendMessageAction`.

```ts
class SendMessageAction extends Action {
  constructor(readonly text: string) { super(); }

  async reduce() {
    await api.sendMessage(this.text);
    return null;
  }
}

dispatch(new SendMessageAction('See you at six!'));
```

While the user was typing, an admin made the chat read-only. The server rejects
the message and returns "Permission denied" as plain text.

```ts
const api = {
  async sendMessage(text: string) {
    const response = await fetch('/messages', { method: 'POST', body: text });
    if (!response.ok) {
      throw new Error(await response.text());
    }
  }
};
```

Since `reduce()` awaits `api.sendMessage()`, the error also makes `reduce()` fail.
The action never reaches `return null`.

## Local error handling

If you saw "Permission denied" in a log, how would you know whether the user
tried to send a message, edit one, or delete one?

Override `wrapError()` in `SendMessageAction` to add that context.

```ts
wrapError(error: unknown) {
  return new Error('Could not send the message.', { cause: error });
}
```

The new error describes the operation. Its `cause` keeps the original error.
To keep the original error unchanged, return it directly or omit `wrapError()`.

## Showing a dialog to the user

To tell the user that the message failed to send, throw a
[`UserException`](../basics/user-exceptions). Kiss shows its message in the dialog
you configured with `showUserException`.

You can catch the error in `reduce()` with `try/catch`.

```ts
async reduce() {
  try {
    await api.sendMessage(this.text);
    return null;
  } catch (error) {
    throw new UserException('Could not send the message.', { hardCause: error });
  }
}
```

Or keep the original `reduce()` and return the same `UserException` from `wrapError()`.

```ts
wrapError(error: unknown) {
  return new UserException('Could not send the message.', { hardCause: error });
}
```

## Creating a base action

You may also modify your [base action](./base-action-with-common-logic) to make it easier
to add this behavior to multiple actions:

```ts
import { KissAction, UserException } from 'kiss-for-react';
import { State } from 'State';

export abstract class Action extends KissAction<State> {
  wrapErrorMessage?: () => string;  
  
  wrapError(error: any) {
    if (this.wrapErrorMessage !== undefined)
      return new UserException(this.wrapErrorMessage(), {hardCause: error});
    return error;
  }  
}
```

Now each action only needs to supply its own error message.

```ts
class SendMessageAction extends Action {
  constructor(readonly text: string) { super(); }

  wrapErrorMessage = () => 'Could not send the message.';

  async reduce() {
    await api.sendMessage(this.text);
    return null;
  }
}
```

## Global error handling

Third-party code may also throw errors which should not be considered bugs,
but simply messages to be displayed in a dialog to the user.

For example, the [Firestore JavaScript SDK](https://firebase.google.com/docs/reference/js/firestore#firestoreerrorcode)
uses the error code `unavailable` when the service is temporarily unavailable.
You can convert that error into a `UserException` to show a message to the user.

There are two ways to do that. One of them we already discussed above:
Just convert it in the action itself
by implementing the optional `wrapError()` function:

```ts
class MyAction extends Action {
  
  wrapError(error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'unavailable') {
      return new UserException('Firestore is temporarily unavailable. Try again.').withHardCause(error);
    }
    return error;
  }
}
```

However, then you'd have to add this code to all actions that use Firebase.

A better way is doing it globally, in the `errorObserver`, when you create the store:

```ts              
const store = createStore<State>({
  initialState: new State(),
  errorObserver: ({ error }) => {
    if (error instanceof Error && 'code' in error && error.code === 'unavailable') {
      return new UserException('Firestore is temporarily unavailable. Try again.').withHardCause(error);
    }
    return error;
  },
});
```

The `errorObserver` function will be given all errors,
and it's called **after** the action's own `wrapError()` function, if it exists.

It returns the error to be used. Here, it returns a `UserException`
which will be used instead of the original error.
Otherwise, it just returns the original `error`, so that it will not be modified.
It may also return `null` to disable (swallow) the error.

:::tip

If instead of **returning** an error you **throw** an error inside the `errorObserver`
function, Kiss will catch this error and use it instead the original error. In other
words, returning an error or throwing an error works the same way. But it's recommended that
you return the error instead of throwing it anyway.

:::

## Disabling errors

If you want your action to disable its own errors, locally,
the action's `wrapError()` function may simply return `null`.

For example, suppose you want to let all errors pass through, except for errors of
type `MyException`:

```ts
wrapError(error :any) { 
  return (error instanceof MyException) ? null : error;
}
```

If you want this to happen globally, use the `errorObserver` instead:

```ts
const store = createStore<State>({
  initialState: new State(),
  errorObserver: ({ error }) => (error instanceof MyException) ? null : error,
});
```

## Error observer

An `errorObserver` function can be set during the store creation.
This function will be given all errors that survive the action's `wrapError`,
including those of type `UserException`.

It's called with an object with these fields:

* `error`: The error, after the action's `wrapError`.
* `originalError`: The error before the action's `wrapError`.
* `action`: The action that threw the error, or `null` if the error came from the
  [persistor](../miscellaneous/persistor#persistence-errors).
* `store`: A reference to the store. Use it to read `store.environment`,
  `store.configuration` or `store.state` (see
  [dependency injection](../miscellaneous/dependency-injection)). IMPORTANT: Don't use the
  store to dispatch any actions, as this may have unpredictable results.

The `errorObserver` is the ideal place to log errors, as you have all the information you may
need, including the `action` that dispatched the error, which you can use to log the action
name, as well as any action properties you may find interesting.

After you log the error, you must return the error to be used:

* If it returns the same `error`, the error is used unaltered.

* If it returns a different error, that one is used instead.

* If it returns `null` (or `undefined`, or nothing), the error is considered dealt with,
  and will be "swallowed". This is usually what we want to do in production,
  after logging the error.

For example, if you want to disable all errors in _production_, but send them to a monitoring
service like Sentry; and you want to throw all errors during _development_ and _tests_, pass
the [`environment`](../miscellaneous/dependency-injection) to the store, and read it from the
`store` in the observer:

```ts
const store = createStore<State>({
  initialState: new State(),
  environment: Environment.production, // Here!
  errorObserver: ({ error, action, store }) => {

    // In development and tests, we return the error so that it's thrown,
    // and we can see it in the console. We also always return
    // UserExceptions, so that they can be shown to the user.
    if (store.environment !== Environment.production || (error instanceof UserException)) { 
      return error;
    }
    // In production, we send the error to the monitoring service,
    // and swallow it by returning null.
    else {
      Sentry.captureException(error, { extra: { action: String(action ?? 'the persistor') } });
      return null;
    }
  },
});
```

The opt-in lint rule `error-observer-without-environment` reminds you to pass the
`environment` when the store has an `errorObserver`.

Note that if you return `null` for a `UserException`, it will not be shown to the user,
and the action will not count as failed.

The `errorObserver` is also given the errors of the [persistor](../miscellaneous/persistor#persistence-errors).
For those errors, the `action` is `null`. A `UserException` is shown to the user.
Since there is no `dispatch` call to throw the other errors to,
they become unhandled promise rejections. Return `null` if you don't want that,
for example after logging the error.

## Catching errors where the action is dispatched

An error goes through the action's `wrapError`, then the `errorObserver`, then the
action's `after()` runs. Then the error is either swallowed or thrown back to the code
that dispatched the action:

* If `wrapError` or the `errorObserver` returns `null`, the error is swallowed.

* If the error is a `UserException`, it's shown to the user, and swallowed.

* All other errors are thrown back.

When the error is thrown back, where you can catch it depends on how you dispatched the action:

| Action | `try { dispatch(...) } catch`   | `try { await dispatchAndWait(...) } catch` |
|--------|---------------------------------|--------------------------------------------|
| Sync   | Caught                          | Caught                                     |
| Async  | Not caught: unhandled rejection | Caught                                     |

A sync action fails before `dispatch` returns, so `dispatch` throws the error.
An async action fails after `dispatch` has already returned, so there's nobody to throw it to,
and it becomes an unhandled promise rejection. That's the same thing that happens to
any async code you don't await.

To catch errors from async actions, use `dispatchAndWait`. Its promise rejects with the error:

```ts
try {
  await store.dispatchAndWait(new LoadText());
} catch (error) {
  // Handle the error here.
}
```

If the error is swallowed, the promise doesn't reject. It resolves with the
[action status](./action-status), and the error is in `status.originalError`.

`dispatchAndWaitAll` works the same way. If some actions fail, all of them still finish,
and only then does the promise reject, with the error of the first failed action in the list.

## UserExceptionAction

As [previously discussed](../basics/user-exceptions), the `UserException` is a special type of error
that Kiss automatically catches and shows to the user in a dialog or another UI element of your
choice.

For this to work, you must throw the `UserException` from inside an
action's `before()` or `reduce()` functions. Only then will Kiss be able to
catch the exception and show it to the user.

However, if you are **not** inside an action, but you still want to show an error dialog to the
user, you may use the provided `UserExceptionAction`.

```ts
dispatch(new UserExceptionAction('Please enter a valid number'));
```

This action simply throws a corresponding `UserException` from its own `reduce()` function.

The `UserExceptionAction` is also useful inside of actions themselves,
if you want to display an error dialog to the user,
but you don't want to interrupt the action by throwing an exception.

For example, here an invalid number will show an error dialog to the user,
but the action will continue running and set the counter state to `0`:

```ts
class ConvertAction extends Action {
  constructor(private text: string) { super(); }

  reduce() {
    let value = parseInt(this.text);

    if (isNaN(value)) { 
      this.dispatch(new UserExceptionAction('Please enter a valid number'));
      value = 0;
    }  
    
    return { counter: value };
  }
}
```

