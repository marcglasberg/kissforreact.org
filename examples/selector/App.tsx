import React from "react";
import { createStore, StoreProvider, useSelect } from "kiss-for-react";

class State {
  constructor(public readonly counter: number = 0) {}
}

const store = createStore<State>({
  initialState: new State(42),
});

export default function App() {
  return (
    <StoreProvider store={store}>
      <AppContent />
    </StoreProvider>
  );
}

function AppContent() {
  const counter = useSelect((state: State) => state.counter);

  return <h1>Counter: {counter}</h1>;
}
