import "./styles.css";
import React from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  useSelect,
  useStore,
} from "kiss-for-react";

class State {
  constructor(public readonly counter: number = 0) {}

  add(value: number) {
    return new State(this.counter + value);
  }

  increment() {
    return this.add(1);
  }

  decrement() {
    return this.add(-1);
  }
}

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: new State(0),
});

// Base `Action` class, to simplify declaring actions.
abstract class Action extends KissAction<State> {}

// Actions may now extend the base `Action` class.
// We may write `class Add extends Action`,
// instead of `class Add extends KissAction<State>`
class Add extends Action {
  constructor(readonly value: number) {
    super();
  }

  reduce() {
    return this.state.add(this.value);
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

// All our components now have access to the state and the store.
// To change the state, we "dispatch" actions.
function AppContent() {
  const counter = useSelect((state: State) => state.counter);
  const store = useStore();

  return (
    <div className="App">
      <h1>Counter: {counter}</h1>
      <button onClick={() => store.dispatch(new Add(1))}>Increment</button>
      <button onClick={() => store.dispatch(new Add(-1))}>Decrement</button>
    </div>
  );
}
