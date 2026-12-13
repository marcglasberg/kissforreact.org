import "./styles.css";
import React from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  useSelect,
  useStore,
  useIsWaiting,
} from "kiss-for-react";

class State {
  constructor(public readonly counter: number = 0) {}

  add(value: number) {
    return new State(this.counter + value);
  }
}

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: new State(0),
});

// Base `Action` class, to simplify declaring actions.
abstract class Action extends KissAction<State> {}

// Async actions can `await` for async processes to finish.
class Increment extends Action {
  async reduce() {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return (state: State) => state.add(1);
  }
}

// We wrap the component tree with a `StoreProvider`.
export default function App() {
  return (
    <StoreProvider store={store}>
      <AppContent />
    </StoreProvider>
  );
}

// We use the `useIsWaiting` hook to check if
// the `Increment` action is running or not.
function AppContent() {
  const counter = useSelect((state: State) => state.counter);
  const store = useStore();
  const isWaiting = useIsWaiting(Increment);

  return (
    <div className="App">
      <h1>Counter: {counter}</h1>

      <button
        disabled={isWaiting}
        onClick={() => store.dispatch(new Increment())}
      >
        Increment
      </button>
    </div>
  );
}
