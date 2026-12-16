---
sidebar_position: 6.5
---

# Linter rules

The Kiss ESLint plugin catches mistakes that TypeScript can miss, and you **must** use it.
Once you've [set up the plugin](https://github.com/marcglasberg/kiss-for-react/tree/main/eslint-plugin#install),
run `npx eslint .` to check your project. Running `tsc` alone skips these checks.

## Components and hooks

- `no-new-object-in-use-select` **error** — A `useSelect` or `useSelector` selector returns a new object or array on every call.
  This prevents unnecessary component re-renders when unrelated parts of the state change.

- `new-values-in-use-object` — A `useObject` selector creates fresh values inside its result, defeating shallow comparison.
  This prevents a single new reference from triggering a re-render when the selected values are unchanged.

- `avoid-use-all-state` — A component uses `useAllState()` or selects the entire state, so every state change triggers a render.
  This lets components skip renders when only unrelated fields change.

- `store-in-selector` **error** — A selector or wait condition dispatches an action or reads state from outside its parameter.
  This helps prevent repeated side effects and decisions based on stale state.

- `no-fetch-in-component-or-hook` **opt-in** — A component or custom hook makes a direct `fetch` or Axios request, including in an effect or event handler.
  Move the request to an action or a service it calls so components share the same loading, retry and error handling.

- `dispatch-in-render` — A component dispatches an action during render, which can cause an infinite loop.
  This prevents a render from repeatedly sending the same request or applying the same update.

- `store-state-in-render` — A component reads `store.state` during render without subscribing to changes.
  This helps prevent the UI from showing old data after the store changes.

- `then-on-dispatch-and-wait` — A `.then()` callback ignores the status from `dispatchAndWait` and can run even after failure or cancellation.
  This helps prevent the app from closing a form or showing a success message after a failed save.

- `conditional-status-hook` **error** — A conditional expression can skip a call to `useIsWaiting`, `useIsFailed` or `useExceptionFor`.
  This prevents hook order errors when a condition changes between renders.

## Reducers and state updates

- `stale-state-after-await` **error** — An async reducer builds its result from a snapshot of `this.state` saved before an `await`, risking lost updates.
  This prevents the reducer from overwriting changes another action made during the wait.

- `prefer-state-parameter` — The function returned by an async reducer reads `this.state` instead of its state parameter.
  This makes it clear that the update uses the latest state supplied by Kiss.

- `no-state-mutation` **error** — Code changes state in place, for example by assigning a field or calling `push` on a state array.
  With type information, the rule also catches changes that [freezing the state](./miscellaneous/freezing-the-state#limitations)
  cannot prevent, such as calling `setTime` on a date in the state.

- `reduce-without-await` — An `async reduce()` method contains no `await`.
  This avoids unnecessary waiting indicators and keeps synchronous actions compatible with `dispatchSync`.

- `prefer-return-null` — A reducer returns the unchanged state instead of `null`.
  This makes intentional no-op updates easy to spot during review.

## Action definitions

If you prefer function actions, turn off `prefer-class-actions` when you enable `prefer-function-actions`.

- `prefer-class-actions` — An action uses a function factory instead of a class.
  This keeps action definitions consistent in projects that use classes.

- `prefer-function-actions` **opt-in** — A concrete class extends `KissAction` directly when it could be a function action.
  This keeps ordinary actions in function form while allowing specialized actions to use inheritance.

- `function-action-return-types` — A TypeScript function action has missing or incorrect return annotations, or a redundant factory return type with `configureActions`.
  This helps prevent circular type inference and the loss of type information for custom getters and setters.

- `function-action-definition` **error** — A function action's `type` identifies the wrong factory or an arrow callback captures the wrong `this`.
  This helps prevent action tracking errors and keeps callbacks from reading state through the wrong object.

- `extend-base-action` — A class extends `KissAction` directly instead of the app's base action.
  This keeps shared helpers and typed dependencies available to all subclasses.

- `dependencies-cast-in-action` — An action casts `store.deps`, `store.env` or `store.config` instead of declaring their types.
  This helps prevent type assertions from hiding mistakes in how actions use store dependencies.

## Action lifecycle

- `async-after` **error** — An action's `after()` is async or returns a promise that Kiss won't wait for.
  This helps prevent cleanup from racing with code that runs when the action finishes.

- `after-throws` — An uncaught `throw` in `after()` produces an error that Kiss only logs.
  This helps prevent cleanup failures from going unnoticed by callers.

- `missing-super-in-override` **error** — An override skips a required `super` call or replaces a method that implements a built-in feature.
  This prevents overrides from silently disabling optimistic updates, pagination or other built-in behavior.

- `lifecycle-method-call` **error** — Code outside an action calls a lifecycle method such as `reduce()` directly, bypassing dispatch.
  This prevents calls that skip store setup or run lifecycle methods out of order.

- `avoid-abort-dispatch` **opt-in** — An action overrides `abortDispatch`.
  This helps teams avoid custom dispatch checks when a built-in feature like `nonReentrant` already covers the case.

- `avoid-wrap-reduce` **opt-in** — An action overrides `wrapReduce`.
  This helps teams avoid writing their own reducer wrappers for features like retries.

## Retries, polling and concurrency

- `retry-requires-async-reduce` **error** — An action uses `retry` or `unlimitedRetryCheckInternet` with a synchronous reducer.
  This prevents dispatch failures caused by enabling retries on a reducer that cannot use them.

- `retry-without-non-reentrant` — An action uses `retry` without `nonReentrant`, so a second dispatch can overlap a retry.
  This helps prevent duplicate requests while the original action is still retrying.

- `async-feature-in-sync-action` — An action uses `nonReentrant` or `checkInternet` with a synchronous reducer.
  This avoids redundant concurrency checks and unexpected failures in `dispatchSync`.

- `incompatible-action-features` **error** — An action combines features that make the store throw a `StoreException` at dispatch.
  This catches invalid combinations such as `throttle` with `nonReentrant` before the action runs.

- `polling-with-caveat` **error** — A feature on the action that controls polling can block or delay `Poll.stop`.
  This helps ensure users can stop polling even when the device is offline.

- `polling-action-restarts-polling` — The action created for each tick starts, stops or restarts polling.
  This prevents individual ticks from disrupting the polling schedule.

- `server-push-associated-action` **error** — A `ServerPush` key cannot match the key of its associated `OptimisticSyncWithPush` action.
  This helps prevent incoming updates from going unmatched while a request is in flight.

- `missing-key-params` **opt-in** — An action with fields uses one default key for all instances during non-reentrant dispatch, optimistic sync or page loading.
  This helps prevent a request for one item from blocking or replacing a request for another.

## Dispatching and waiting

- `dispatch-sync-async-action` **error** — Code passes an asynchronous action to `dispatchSync`.
  This prevents a runtime exception when an action needs time to finish.

- `dispatch-same-action-twice` **error** — Code dispatches the same action instance twice.
  This prevents a `StoreException` caused by reusing an action that already has a dispatch status.

- `dispatch-before-store-ready` **error** — Code dispatches before awaiting `store.ready()` on a newly created store with a persistor.
  This prevents the store from rejecting actions during startup.

- `dispatch-in-effect` — A dispatch in `useEffect` or `useLayoutEffect` can run before the store finishes restoring state.
  This helps prevent intermittent startup failures when a component mounts before the store is ready.

- `dispatch-and-wait-unlimited-retries` — A call to `dispatchAndWait` or `dispatchAndWaitAll` can wait forever for an action with unlimited retries.
  This helps prevent a loading screen or disabled button from getting stuck during a prolonged outage.

- `sequential-deadlock` **error** — A sequential action waits for another action in the same queue, preventing both from finishing.
  This prevents a deadlock that would also block every later action in the queue.

- `wait-fail-never-matches` — Code checks `isWaiting` or `useIsWaiting` for a synchronous action that finishes before the check can see it running.
  This avoids loading indicators that can never appear.

- `wait-condition-without-timeout` — Code outside tests disables the timeout for `waitCondition`, `dispatchWhen` or `useDispatchWhen`.
  This helps prevent abandoned conditions from running on every future state change.

## State classes and events

If you prefer plain objects, turn off `prefer-class-state` when you enable `prefer-plain-object-state`.

- `prefer-class-state` — A store or action uses a plain object as its root state.
  This lets reducers rely on the same state methods and getters throughout the app.

- `prefer-plain-object-state` **opt-in** — A store or action uses a class instance as its root state.
  This helps prevent object spread from silently dropping class methods during updates.

- `missing-state-class` **opt-in** — A state class lacks `@stateClass` or a class outside the state has it.
  This keeps the set of annotated classes consistent with the actual state model.

- `missing-type-name` **opt-in** — A state class lacks its own stable type name for `ClassPersistor`.
  This helps keep saved data readable after class names change during refactoring or minification.

- `state-class-must-be-immutable` — A state class has a field that isn't `readonly`.
  This lets TypeScript prevent field assignments that bypass change detection.

- `state-methods-must-be-sync` — A state class has an asynchronous instance method or function field.
  This keeps asynchronous work in actions where Kiss can track progress and failures.

- `prefer-readonly-collections` — A state field uses a mutable array, `Map` or `Set` type.
  This lets TypeScript block in-place changes such as `push` even when the field itself is already `readonly`.

- `non-state-object-in-state` — This check requires type information to detect objects such as promises, sockets, DOM nodes and React refs in state fields.
  This helps prevent persistence failures when saving or restoring state.

- `copy-missing-field` — A state class's `copy()` or `copyWith()` method gives callers no way to update one of its fields.
  This prevents copied state from silently retaining an outdated field value.

- `copy-missing-constructor-argument` — A state class's `copy()` or `copyWith()` omits a constructor argument for an optional field or a field with a default value.
  For example, omitting `active` from `new State(name)` can reset it to `false` when you only wanted to change the name.

- `event-name-suffix` — An `Evt` or `EvtState` field has a name that doesn't end in `Evt`.
  This helps readers distinguish one-time events from values they can read repeatedly.

- `event-not-spent-initially` — An event in the initial state starts unspent and fires when a component first uses it.
  This prevents unexpected dialogs, notifications or navigation when a screen first opens.

- `missing-initial-state` **opt-in** — A store gets its initial state from somewhere other than the state class's static `initialState`.
  This helps keep startup, tests and resets from using different defaults.

- `route-in-state` **opt-in** — A state field name such as `currentRoute` or `pathname` suggests it duplicates router state.
  This prevents a second copy of the route from falling out of sync with the router.

## Error handling

- `user-exception-outside-action` — A component, hook or `after()` method throws a `UserException` where Kiss won't show it to the user.
  This helps prevent a failed operation from leaving the user without an explanation.

- `user-exception-without-cause` — A `UserException` replaces an error without preserving it as `hardCause`.
  This preserves the original error for logging and debugging.

- `throw-in-error-observer` — The store's `errorObserver` throws an error instead of returning it.
  This makes an intentional error replacement easy to distinguish from a bug in the observer.

- `error-observer-without-environment` **opt-in** — A store has an `errorObserver` but no `env` to distinguish development, tests and production.
  This helps keep development and test failures out of production error reports.

## Tests and debugging

- `expect-without-waiting` — A test checks `store.state` with `expect` before waiting for an async dispatch to finish.
  This prevents assertions from passing or failing based on the state before the update.

- `testing-feature-in-production` — Code outside tests uses test helpers such as mocks, recording or waiting for all actions.
  This helps prevent production code from replacing real actions, retaining every state change or waiting indefinitely.

- `action-status-details-in-production` — Code outside tests checks whether individual lifecycle methods have finished.
  This helps prevent the app from treating a completed reducer as proof that the whole action succeeded.

- `debug-observer-in-release` — A persistence printer or console-only observer runs without an environment check.
  This avoids the cost of logging every action, state change or persistence call in production.

## Action and file names

Choose at most one naming rule for actions and one for files.

- `action-name-ends-with-action` **opt-in** — An action name lacks the `Action` suffix used in `LoadUserAction`.
  This makes actions easy to recognize alongside other classes and functions.

- `action-name-ends-with-underscore-action` **opt-in** — An action name lacks the `_Action` suffix used in `LoadUser_Action`.
  This gives actions a distinctive suffix that is easy to search for across the project.

- `action-name-without-action` **opt-in** — An action name ends in `Action`.
  This keeps dispatch calls concise and consistent, as in `dispatch(new LoadUser())`.

- `action-file-name-ends-with-action` **opt-in** — A file declaring actions lacks an `Action` or `Actions` suffix before the extension.
  This keeps files such as `UserActions.ts` near related files such as `User.ts` in alphabetical lists.

- `action-file-name-starts-with-action` **opt-in** — A file declaring actions lacks an `Action` or `Actions` prefix.
  This groups action files together in alphabetical lists so developers can find them quickly.
