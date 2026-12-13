import "./styles.css";
import React, { useState } from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  useSelect,
  useStore,
} from "kiss-for-react";
import { State, TodoList, TodoItem } from "./State";

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: State.initialState,
});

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

// A title, and input to add items, the list of items,
// and a button to remove all.
function AppContent() {
  return (
    <div className="app">
      <h1>Todo List</h1>
      <TodoInput />
      <ListOfTodos />
      <RemoveAllButton />
    </div>
  );
}

// Input with an `Add` button.
// When the button is clicked, will dispatch an `AddTodoAction`.
function TodoInput() {
  const [inputText, setInputText] = useState<string>("");
  const store = useStore();

  async function processInput(text: string) {
    const status = await store.dispatchAndWait(new AddTodoAction(text));
    if (status.isCompletedOk) setInputText("");
  }

  return (
    <div>
      <input
        className="todoInput"
        maxLength={50}
        placeholder="Type here..."
        value={inputText}
        onChange={(e) => {
          setInputText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") processInput(inputText);
        }}
      />

      <button onClick={() => processInput(inputText)}>Add</button>
    </div>
  );
}

// Vertical list of the todo items in the list.
function ListOfTodos() {
  const todoItems = useSelect((state: State) => state.todoList.items);

  return (
    <div className="listOfTodos">
      {todoItems.map((item, index) => (
        <TodoItemComponent key={index} item={item} />
      ))}
    </div>
  );
}

function TodoItemComponent({ item }: { item: TodoItem }) {
  return <div>{item.text}</div>;
}

// Button removes all items, by dispatching `RemoveAllTodosAction`.
function RemoveAllButton() {
  const store = useStore();
  return (
    <button onClick={() => store.dispatch(new RemoveAllTodosAction())}>
      Remove All
    </button>
  );
}

// Action to add a todo item with the given text.
class AddTodoAction extends Action {
  constructor(readonly text: string) {
    super();
  }

  reduce() {
    const text = this.text.trim();
    if (!text) return null;

    let currentTodoList = this.state.todoList;
    let newTodoList = currentTodoList.addTodoFromText(text);
    return this.state.withTodoList(newTodoList);
  }
}

// Action to remove all todo items from the list.
export class RemoveAllTodosAction extends Action {
  reduce() {
    return this.state.withTodoList(TodoList.empty);
  }
}
