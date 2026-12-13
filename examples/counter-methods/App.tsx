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

  increment() {
    return new State(this.counter + 1);
  }

  decrement() {
    return new State(this.counter - 1);
  }
}

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: new State(0),
});

class Increment extends KissAction<State> {
  reduce() {
    return this.state.increment();
  }
}

class Decrement extends KissAction<State> {
  reduce() {
    return this.state.decrement();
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
// To change the state, we "dispatch" an action.
function AppContent() {
  const counter = useSelect((state: State) => state.counter);
  const store = useStore();

  return (
    <div className="App">
      <h1>Counter: {counter}</h1>
      <button onClick={() => store.dispatch(new Increment())}>
        Increment
      </button>
      <button onClick={() => store.dispatch(new Decrement())}>
        Decrement
      </button>
    </div>
  );
}
