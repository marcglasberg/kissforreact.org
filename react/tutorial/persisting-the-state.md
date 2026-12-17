---
sidebar_position: 9
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Persisting the state

Finally, let's save the todo list on the user's device so they can close the app
and reopen it later without losing their todos.

You can implement your own persistor, as long as it follows the abstract `Persistor` 
interface, provided by Kiss.

## ClassPersistor

Kiss comes out of the box with the `ClassPersistor` that implements the `Persistor`
interface. It saves the entire state and uses the built-in
[Serializer](../miscellaneous/serializer) to restore our class instances and their methods.

Add a [stable name](../miscellaneous/persistor#minification) to
each of `State`, `TodoList` and `TodoItem`. For example, add
`static readonly typeName = 'TodoItem';` inside `TodoItem`.

In the app's entry point, import `ClassPersistor` from `kiss-for-react` and
`State`, `TodoList` and `TodoItem` from your state file.
Create the persistor before you create the store:

<Tabs>
<TabItem value="rw" label="React">

```tsx
// Save each change so you can reload the page immediately.
class TodoPersistor extends ClassPersistor<State> {
  get throttle() { return null; }
}

const persistor = new TodoPersistor(

  // loadSerialized
  async () => window.localStorage.getItem('state'),

  // saveSerialized
  async (serialized: string) => window.localStorage.setItem('state', serialized),

  // deleteSerialized
  async () => window.localStorage.removeItem('state'),

  // classesToSerialize
  [State, TodoList, TodoItem]
);
```

</TabItem>
<TabItem value="rn" label="React Native">

```tsx
import AsyncStorage from '@react-native-async-storage/async-storage';

const persistor = new ClassPersistor<State>(

  // loadSerialized
  async () => AsyncStorage.getItem('state'),

  // saveSerialized
  async (serialized) => AsyncStorage.setItem('state', serialized),

  // deleteSerialized
  async () => AsyncStorage.removeItem('state'),

  // classesToSerialize
  [State, TodoList, TodoItem]
);
```

</TabItem>
</Tabs>

## Wait for the store before rendering

Pass the persistor to `createStore`. Kiss loads the saved state automatically.
On the web, replace the store creation and rendering code in `main.tsx` with the
following function and call it once, after defining `persistor` and `userExceptionDialog`.

```tsx title="main.tsx"
async function startApp() {
  const store = createStore<State>({
    initialState: State.initialState,
    showUserException: userExceptionDialog,
    persistor,
  });

  await store.ready(); // Waits until the persisted state is loaded

  const root = createRoot(document.getElementById('root')!);
  root.render(
    <React.StrictMode>
      <StoreProvider store={store}>
        <App />
      </StoreProvider>
    </React.StrictMode>
  );
}

startApp();
```

By waiting for `store.ready()` before rendering, we can use the saved state
as soon as `App` mounts.

## Try it yourself

Add some items to the list, mark some of them as completed, and then **reload the page**.
You should see the same items and their completed status.

<KissExample name="todo-persistence" />

Learn more about [Persistor](../miscellaneous/persistor).
