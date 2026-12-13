import "./styles.css";
import React from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  useSelect,
  useDispatch,
} from "kiss-for-react";

class State {
  constructor(
    public readonly counter: number = 0,
    public readonly hasBarrier: boolean = false
  ) {}

  increment() {
    return new State(this.counter + 1, this.hasBarrier);
  }

  copy({ counter = this.counter, hasBarrier = this.hasBarrier } = {}) {
    return new State(counter, hasBarrier);
  }
}

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: new State(0),
});

// Base `Action` class, to simplify declaring actions.
// It allows derived actions to include `barrier = true;`
// to add a modal barrier while the action runs.
export abstract class Action extends KissAction<State> {
  barrier = false;
  before() {
    if (this.barrier) this.dispatch(new BarrierAction(true));
  }
  after() {
    if (this.barrier) this.dispatch(new BarrierAction(false));
  }
}

// This action adds/removes the screen barrier.
class BarrierAction extends Action {
  constructor(public hasBarrier: boolean) {
    super();
  }

  reduce() {
    return this.state.copy({ hasBarrier: this.hasBarrier });
  }
}

// This action implements `before` and `after`
// to dispatch `BarrierAction`.
class Increment extends Action {
  barrier = true;

  async reduce() {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return (state: State) => state.increment();
  }
}

export default function App() {
  return (
    <StoreProvider store={store}>
      <AppContent />
    </StoreProvider>
  );
}

function AppContent() {
  const counter = useSelect((state: State) => state.counter);
  const dispatch = useDispatch();

  return (
    <>
      <Barrier />
      <div className="App">
        <h1>Counter: {counter}</h1>
        <h5>
          When you press the button below, it dispatches the{" "}
          <b>Increment</b> action, that takes 1 second to increment the
          counter. The action adds a dark screen barrier when it starts, and
          then removes the barrier when it finishes.
        </h5>
        <button onClick={() => dispatch(new Increment())}>Increment</button>
      </div>
    </>
  );
}

// The barrier component uses `state.hasBarrier`.
function Barrier() {
  let hasBarrier = useSelect((state: State) => state.hasBarrier);
  return hasBarrier ? <div className="Barrier" /> : <></>;
}
