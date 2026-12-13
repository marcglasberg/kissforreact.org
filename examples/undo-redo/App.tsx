import "./styles.css";
import React from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  UpdateStateAction,
  useAllState,
  useSelect,
  useStore,
} from "kiss-for-react";

// The app state
class State {
  constructor(
    public counter1: number,
    public counter2: number,
    public counter3: number,
    public index: number
  ) {}
}

// Create the store with the stateObserver that saves the history.
const store = createStore<State>({
  initialState: new State(0, 0, 0, 0),
  stateObserver: stateObserver,
});

// Array that contains the saved states.
let stateHistory: State[] = [new State(0, 0, 0, 0)];

// The state observer that saves all the states.
function stateObserver(
  action: Action,
  prevState: State,
  newState: State,
  error: any,
  dispatchCount: number
) {
  if (!(action instanceof UpdateStateAction)) {
    stateHistory = stateHistory.slice(0, newState.index);
    stateHistory.push(newState);
  }
}

// Base `Action` class, to simplify declaring actions.
abstract class Action extends KissAction<State> {}

// We wrap the component tree with a `StoreProvider`.
export default function App() {
  return (
    <StoreProvider store={store}>
      <AppContent />
    </StoreProvider>
  );
}

// The increment buttons, the undo/redo buttons, and the history.
function AppContent() {
  const state: State = useAllState();
  return (
    <div className="app">
      <h1>
        {state.counter1} | {state.counter2} | {state.counter3}
      </h1>
      <div className="button-row">
        <IncrementButton v1={1} v2={0} v3={0} />
        <IncrementButton v1={0} v2={1} v3={0} />
        <IncrementButton v1={0} v2={0} v3={1} />
      </div>
      <div className="button-row">
        <UndoButton />
        <RedoButton />
      </div>
      <History />
    </div>
  );
}

function IncrementButton({
  v1,
  v2,
  v3,
}: {
  v1: number;
  v2: number;
  v3: number;
}) {
  const store = useStore();
  return (
    <button onClick={() => store.dispatch(new Add(v1, v2, v3))}>+</button>
  );
}

// Action called by the increment buttons.
class Add extends Action {
  constructor(
    readonly value1: number,
    readonly value2: number,
    readonly value3: number
  ) {
    super();
  }
  reduce() {
    return new State(
      this.state.counter1 + this.value1,
      this.state.counter2 + this.value2,
      this.state.counter3 + this.value3,
      this.state.index + 1
    );
  }
}

function UndoButton() {
  const store = useStore();
  const state: State = useAllState();

  return (
    <button
      onClick={() => {
        var newIndex = state.index - 1;
        console.log("newIndex = " + newIndex);

        if (newIndex >= 0)
          store.dispatch(
            new UpdateStateAction((state) => stateHistory[newIndex])
          );
      }}
    >
      Undo
    </button>
  );
}

function RedoButton() {
  const store = useStore();
  const state: State = useAllState();

  return (
    <button
      onClick={() => {
        var newIndex = state.index + 1;
        console.log("newIndex = " + newIndex);

        if (newIndex < stateHistory.length)
          store.dispatch(
            new UpdateStateAction((state) => stateHistory[newIndex])
          );
      }}
    >
      Redo
    </button>
  );
}

// Component that shows the history in the screen.
// Current and previous states are shown in black.
// The states that were undone are shown in grey.
function History() {
  let currentIndex = useSelect((state: State) => state.index);

  return (
    <div>
      <p>History:</p>
      {stateHistory.map((state, index) => (
        <div
          key={index}
          style={{
            color: state.index <= currentIndex ? "black" : "#CCC",
          }}
        >
          State {state.index + 1} →
          <b>{` ${state.counter1} | ${state.counter2} | ${state.counter3}`}</b>
          <br />
        </div>
      ))}
    </div>
  );
}
