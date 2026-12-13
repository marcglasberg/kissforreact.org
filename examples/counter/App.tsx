import "./styles.css";
import React from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  useSelect,
  useStore,
} from "kiss-for-react";

type State = {
  counter: number;
};

// We declare the store with its initial state.
// The state is a plain JavaScript object with a counter.
const store = createStore<State>({
  initialState: {
    counter: 0,
  },
});

// We create an "action" called `Increment`.
class Increment extends KissAction<State> {
  reduce() {
    return {
      counter: this.state.counter + 1,
    };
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
    </div>
  );
}
