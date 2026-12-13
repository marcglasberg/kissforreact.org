---
sidebar_position: 8
---

# Dependency injection

Your actions use services: API clients, repositories, analytics, etc. You can import them
from modules, but Kiss also lets you inject them directly into the **store**, and then access
them in your actions and components.

One advantage of this approach is that the dependencies are scoped to the store, so they live
and die with the store. This is especially useful in tests, as
[explained below](#why-inject-into-the-store).

The store takes three separate parameters for this:

* **`env`** — Says if the app is running in production, staging, development,
  testing, etc.
* **`deps`** — A factory that creates services such as repositories and API clients.
* **`config`** — A factory that creates the feature flags and other settings.

All three are meant to be immutable, and not to change while the app runs.

## Environment

The environment is usually an enum:

```ts
enum Environment {
  production = 'production',
  staging = 'staging',
  testing = 'testing',
}
```

Pass it to the store:

```ts
const store = createStore<State, unknown, Environment>({
  initialState: State.initialState,
  env: Environment.production, // Here!
});
```

## Dependencies

The dependencies are created by a **factory function that gets the store**, so that they can
vary according to the environment and the configuration:

```ts
interface Dependencies {
  loadUser(id: number): Promise<User>;
}

function createDependencies(store: Store<State, unknown, Environment>): Dependencies {
  switch (store.env) {
    case Environment.production: return new DependenciesProduction();
    case Environment.staging: return new DependenciesStaging();
    default: return new DependenciesTesting();
  }
}
```

Pass the factory to the store:

```ts
const store = createStore<State, Dependencies, Environment>({
  initialState: State.initialState,
  env: Environment.production,
  deps: createDependencies, // Here!
});
```

## Configuration

Use the configuration for feature flags and other configuration values:

```ts
class Config {
  constructor(
    readonly isABTestingOn: boolean = false,
    readonly showAdminConsole: boolean = false,
  ) {}
}
```

Just like the dependencies, the configuration is created by a factory function that gets the
store:

```ts
const store = createStore<State, Dependencies, Environment, Config>({
  initialState: State.initialState,
  env: Environment.production,
  deps: createDependencies,
  config: (store) => new Config(), // Here!
});
```

Note the configuration is created **before** the dependencies, so that the dependencies
factory may read `store.config`.

## Accessing them in actions

The type arguments for `Store` and `KissAction` follow the same order.
After `State` come `Dependencies`, `Environment` and `Config`. Each omitted type
defaults to `unknown`. For example, use `KissAction<State, unknown, Environment>`
when you only need to type `this.env`.

Actions read the services through `this.deps`, the environment through `this.env`
and the settings through `this.config`. You can specify their types in three ways.

### Share types across class actions

When several actions use the same services, declare the types once in a
[base action](../advanced-actions/base-action-with-common-logic).
Each subclass inherits the types.

```ts
abstract class Action extends KissAction<State, Dependencies, Environment, Config> {}

class LoadUser extends Action {
  constructor(readonly id: number) { super(); }

  async reduce() {
    const user = await this.deps.loadUser(this.id);
    return (state: State) => state.copy({ user });
  }
}
```

### Type an individual class action

If only one action needs the service, you can specify the type directly on that class.

```ts
class LoadUser extends KissAction<State, Dependencies> {
  constructor(readonly id: number) { super(); }

  async reduce() {
    const user = await this.deps.loadUser(this.id);
    return (state: State) => state.copy({ user });
  }
}
```

### Share types across function actions

For [function actions](../basics/function-actions), call `configureActions` once.
It returns a `createAction` function. Every action you create with that function
gets the same types.

```ts
import { configureActions, type AsyncReducer } from 'kiss-for-react';

const createAction = configureActions<State, Dependencies, Environment, Config>();

const LoadUser = (id: number) => createAction({
  type: LoadUser,
  async reduce(): AsyncReducer<State> {
    const user = await this.deps.loadUser(id);
    return state => state.copy({ user });
  },
});
```

The `dependencies-cast-in-action` lint rule warns when an action casts `store.deps`,
`store.env` or `store.config`. The warning suggests where to specify the types for
the kind of action you are writing.

## Accessing them in components

Components should usually not be aware of the dependencies, but they may need the environment
and the configuration, for example to show a debug banner, or to hide a feature behind a flag.
Use the `useEnv` and `useConfig` hooks, giving them the type:

```tsx
function AdminMenu() {
  const env = useEnv<Environment>();
  const config = useConfig<Config>();

  if (!config.showAdminConsole) return null;
  return <AdminConsole debug={env !== Environment.production} />; // Here!
}
```

If a component needs a service, use `useDeps<Dependencies>()`. These three hooks
read values that stay the same for the lifetime of the store. They do not subscribe
the component to state changes.

## The errorObserver

The `errorObserver` gets the store, so it can read `store.env`. For example, to send
the errors to a monitoring service only in production:

```ts
const store = createStore<State, unknown, Environment>({
  initialState: State.initialState,
  env: Environment.production,
  errorObserver: ({ error, store }) => {
    if (store.env === Environment.production) monitoring.send(error);
    return error;
  },
});
```

The opt-in lint rule `error-observer-without-environment` reports a store created with an
`errorObserver`, but no `env`.

## Why inject into the store?

The main reason is **testing**.

When your actions import their services from modules, your tests replace them with
`jest.mock`, `jest.spyOn`, or a global registry. Modules are singletons: Jest resets them only
between test **files**, not between the tests of the same file. So a mock with internal state,
a spy that isn't restored, or a registry that isn't reset, leaks from one test to the next.
Module mocking is also harder with ESM and Vitest.

With store injection, you provide the environment, the dependencies and the configuration as
**parameters when you create the store in the test**:

```ts
const store = createStore<State, Dependencies, Environment, Config>({
  initialState: State.initialState,
  env: Environment.testing,
  deps: (store) => new DependenciesTesting(),
  config: (store) => new Config(true),
});
```

There is no global to set up or reset. When the test drops the store, its dependencies go with
it, and the next test can't see them anymore. Two stores can use different dependencies at the same time. For example, each test
run with `test.concurrent` or each server-side rendering request can have its own store.

Note that `store.mocks` mocks **actions**, while the injected dependencies mock **services**.
They complement each other.

## Disposing them

Dropping the store does **not** close the resources the dependencies hold (an open socket, a
timer, a database connection). For that, give your dependencies (or your configuration) a
`dispose()` method, or a `[Symbol.dispose]()` or `[Symbol.asyncDispose]()` method, and call
[`store.shutdown()`](./store-props#shutting-down-the-store) when the app finishes, or at the end
of each test:

```ts
class DependenciesTesting implements Dependencies {
  readonly db = openFakeDatabase();

  async loadUser(id: number) { return this.db.users.get(id); }

  async dispose() { await this.db.close(); }
}

afterEach(() => store.shutdown());
```

`store.shutdown()` disposes the [store props](./store-props) first, then the dependencies, then
the configuration, and waits for the async disposals. A disposal that fails is given to the
`errorObserver` (with a `null` action), or logged, and the others are still done. The
dependencies and the configuration can still be read after that.

Kiss keeps dependencies when you [switch accounts](./reset). For a resource that
belongs to one user, such as a listener for their messages, use [store props](./store-props).

> _The dependency injection idea was contributed to AsyncRedux (Kiss's Flutter sibling) by
> <a href="https://github.com/craigomac">Craig McMahon</a>._
