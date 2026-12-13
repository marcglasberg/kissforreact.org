import React from "react";
import { createStore, StoreProvider } from "kiss-for-react";
import State from "./State";

const store = createStore<State>({ initialState: new State(42) });

export default function App() {
  return (
    <StoreProvider store={store}>
      <AppContent />
    </StoreProvider>
  );
}

function AppContent() {
  return <div>some content</div>;
}
