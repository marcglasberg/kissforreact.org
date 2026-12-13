import "./styles.css";
import React, { useState } from "react";
import {
  createStore,
  StoreProvider,
  KissAction,
  ShowUserException,
  useSelect,
  useStore,
  useIsWaiting,
  useIsFailed,
  useExceptionFor,
  useClearExceptionFor,
  UserException,
} from "kiss-for-react";
import { State, TodoList, TodoItem } from "./State";

const userExceptionDialog: ShowUserException = (exception, _count, next) => {
  let message = exception.title
    ? `${exception.title} - ${exception.message}`
    : exception.message;
  window.alert(message);
  next();
};

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: State.initialState,
  showUserException: userExceptionDialog,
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
      <AddRandomTodoButton />
    </div>
  );
}

// Input with an `Add` button.
// When the button is clicked, will dispatch an `AddTodoAction`.
function TodoInput() {
  const [inputText, setInputText] = useState<string>("");
  const store = useStore();
  let isFailed = useIsFailed(AddTodoAction);
  let errorText = useExceptionFor(AddTodoAction)?.errorText ?? "";
  let clearExceptionFor = useClearExceptionFor();

  async function processInput(text: string) {
    const status = await store.dispatchAndWait(new AddTodoAction(text));
    if (status.isCompletedOk) setInputText("");
  }

  return (
    <div>
      <input
        className={`todoInput ${isFailed ? "inputError" : ""}`}
        maxLength={50}
        placeholder="Type here..."
        value={inputText}
        onChange={(e) => {
          setInputText(e.target.value);
          clearExceptionFor(AddTodoAction);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") processInput(inputText);
        }}
      />

      <button onClick={() => processInput(inputText)}>Add</button>
      <div className="errorText">{isFailed && errorText}</div>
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
// If the item already exists, throws an error.
class AddTodoAction extends Action {
  constructor(readonly text: string) {
    super();
  }

  reduce() {
    const text = this.text.trim();
    if (!text) return null;

    let currentTodoList = this.state.todoList;

    if (currentTodoList.ifExists(text)) {
      throw new UserException(`The item "${text}" already exists.`, {
        errorText: `Type something else other than "${text}"`,
      });
    }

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

// Action to add a random todo item, read from an API.
class AddRandomTodoAction extends Action {
  async reduce() {
    let response = await fetch("https://dummyjson.com/todos/random/1");
    if (!response.ok) throw new UserException("API failed.");

    let jsonResponse = await response.json();
    let text = jsonResponse[0].todo;

    return (state: State) =>
      state.withTodoList(state.todoList.addTodoFromText(text));
  }
}

// Button to add a random todo item, by dispatching `AddRandomTodoAction`.
function AddRandomTodoButton() {
  let isLoading = useIsWaiting(AddRandomTodoAction);
  const store = useStore();

  return (
    <button
      onClick={() => store.dispatch(new AddRandomTodoAction())}
      disabled={isLoading}
    >
      {isLoading ? "Loading..." : "Add Random Todo"}
    </button>
  );
}
