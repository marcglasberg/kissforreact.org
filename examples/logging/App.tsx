import "./styles.css";
import React, { useEffect, useState } from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  useAllState,
  useStore,
  UserException,
} from "kiss-for-react";

type State = {
  counter: number;
};

// Create the store with the stateObserver that saves the history.
const store = createStore<State>({
  initialState: { counter: 0 },
  actionObserver: actionObserver,
  stateObserver: stateObserver,
});

// Array that contains the log output.
let logOutput: string[] = [""];

function actionObserver(
  action: Action,
  dispatchCount: number,
  ini: boolean
) {
  let outputText: string =
    `<p style="color: blue">` +
    `action: ${action}, dispatchCount: ${dispatchCount}, ini: ${ini}` +
    (ini ? `` : `<hr>`) +
    `</p>`;

  logOutput.push(outputText);
}

function stateObserver(
  action: Action,
  prevState: State,
  newState: State,
  error: any,
  dispatchCount: number
) {
  let outputText: string =
    error == null
      ? `<p style="color: green">` +
        `action: ${action}, ` +
        `error: ${error}, ` +
        `dispatchCount: ${dispatchCount}<br>` +
        `prevState: ${JSON.stringify(prevState)}, ` +
        `newState: ${JSON.stringify(newState)}<br>` +
        `</p>`
      : `<p style="color: green">` +
        `action: ${action}<br>` +
        `error: ${error}<br>` +
        `dispatchCount: ${dispatchCount}<br>` +
        `prevState: ${JSON.stringify(prevState)}, ` +
        `newState: ${JSON.stringify(newState)}<br>` +
        `</p>`;

  logOutput.push(outputText);
}

// Base `Action` class, to simplify declaring actions.
abstract class Action extends KissAction<State> {}

class UserExceptionAction extends Action {
  constructor(readonly message: string) {
    super();
  }

  reduce(): null {
    throw new UserException(this.message);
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

// The increment button, and the log output.
function AppContent() {
  const state: State = useAllState();
  return (
    <div className="app">
      <h1>Counter: {state.counter}</h1>
      <div className="button-row">
        <DecrementButton />
        <IncrementButton />
        <ErrorButton />
      </div>
      <LogOutput />
    </div>
  );
}

function IncrementButton() {
  const store = useStore();
  return <button onClick={() => store.dispatch(new Add(1))}>+</button>;
}

function DecrementButton() {
  const store = useStore();
  return <button onClick={() => store.dispatch(new Add(-1))}>-</button>;
}

function ErrorButton() {
  const store = useStore();
  return (
    <button
      onClick={() =>
        store.dispatch(new UserExceptionAction("Something failed"))
      }
    >
      Error
    </button>
  );
}

// Action called by the increment buttons.
class Add extends Action {
  constructor(readonly value: number) {
    super();
  }

  reduce() {
    return { counter: this.state.counter + this.value };
  }
}

function LogOutput() {
  const [_, setTick] = useState(0);
  useEffect(() => {
    const intervalId = setInterval(() => {
      setTick((tick) => tick + 1);
    }, 500);
    return () => clearInterval(intervalId);
  }, []);

  return (
    <div>
      <p>
        (<b>actionObserver</b> in blue, <b>stateObserver</b> in green)
      </p>
      <hr />
      {logOutput.map((line, index) => (
        <div key={index} dangerouslySetInnerHTML={{ __html: line }} />
      ))}
    </div>
  );
}
