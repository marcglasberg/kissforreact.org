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

// A single todo item.
export interface TodoItem {
  text: string;
  completed: boolean;
}

export enum Filter {
  showAll = "Showing ALL",
  showCompleted = "Showing COMPLETED",
  showActive = "Showing ACTIVE",
}

// The app state
export interface State {
  todoList: TodoItem[];
  filter: Filter;
}

let userExceptionDialog: ShowUserException = (exception, _count, next) => {
  let message = exception.title
    ? `${exception.title} - ${exception.message}`
    : exception.message;
  window.alert(message);
  next();
};

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: {
    todoList: [],
    filter: Filter.showAll,
  },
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
      <RemoveCompletedButton />
      <AddRandomTodoButton />
      <FilterButton />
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
  const todoList: TodoItem[] = useSelect((state: State) => state.todoList);

  return (
    <div className="listOfTodos">
      {todoList.map((item, index) => (
        <TodoItemComponent key={index} item={item} />
      ))}
    </div>
  );
}

function TodoItemComponent({ item }: { item: TodoItem }) {
  const store = useStore();
  const filter = useSelect((state: State) => state.filter);

  function ifShows(item: TodoItem, filter: Filter) {
    return (
      filter === Filter.showAll ||
      (filter === Filter.showCompleted && item.completed) ||
      (filter === Filter.showActive && !item.completed)
    );
  }

  return ifShows(item, filter) ? (
    <label>
      <input
        type="checkbox"
        checked={item.completed}
        onChange={() => store.dispatch(new ToggleTodoAction(item))}
      />
      <div>{item.text}</div>
    </label>
  ) : (
    <span />
  );
}

// Button removes all items, by dispatching `RemoveAllTodosAction`.
function RemoveAllButton() {
  const store = useStore();
  let isDisabled = useSelect((state: State) => state.todoList.length === 0);

  return (
    <button
      onClick={() => store.dispatch(new RemoveAllTodosAction())}
      disabled={isDisabled}
    >
      Remove All
    </button>
  );
}

// Button removes all completed items, by dispatching `RemoveCompletedTodosAction`.
function RemoveCompletedButton() {
  const store = useStore();
  let isDisabled = useSelect(
    (state: State) =>
      state.todoList.filter((item) => item.completed).length === 0
  );

  return (
    <button
      onClick={() => store.dispatch(new RemoveCompletedTodosAction())}
      disabled={isDisabled}
    >
      Remove Completed
    </button>
  );
}

// Button to change the filter, by dispatching `NextFilterAction`.
// Filter can be: showAll, showActive, or showCompleted.
function FilterButton() {
  const store = useStore();
  const filter = useSelect((state: State) => state.filter);

  return (
    <button
      onClick={() => {
        store.dispatch(new NextFilterAction());
      }}
    >
      {filter}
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

    let ifExists = currentTodoList.some(
      (todo) => todo.text.toLowerCase() === text.toLowerCase()
    );

    if (ifExists) {
      throw new UserException(`The item "${text}" already exists.`, {
        errorText: `Type something else other than "${text}"`,
      });
    }

    const capitalizedText =
      text.charAt(0).toUpperCase() + text.slice(1);

    let newItem = { text: capitalizedText, completed: false };
    let newTodoList = [newItem, ...this.state.todoList];

    return { todoList: newTodoList, filter: this.state.filter };
  }
}

// Action to remove all todo items from the list.
export class RemoveAllTodosAction extends Action {
  reduce() {
    return { todoList: [], filter: this.state.filter };
  }
}

export class RemoveCompletedTodosAction extends Action {
  reduce() {
    let filteredList = this.state.todoList.filter(
      (itemInList) => !itemInList.completed
    );

    return { todoList: filteredList, filter: this.state.filter };
  }
}

class AddRandomTodoAction extends Action {
  async reduce() {
    let response = await fetch("https://dummyjson.com/todos/random/1");
    if (!response.ok) throw new UserException("API failed.");

    let jsonResponse = await response.json();
    const text: string = jsonResponse[0].todo.trim();

    return (state: State) => {
      if (!text || state.todoList.some(
        (todo) => todo.text.toLowerCase() === text.toLowerCase()
      )) return state;

      const newItem = { text, completed: false };
      return { ...state, todoList: [newItem, ...state.todoList] };
    };
  }
}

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

class ToggleTodoAction extends Action {
  constructor(readonly item: TodoItem) {
    super();
  }

  reduce() {
    const newTodoList = this.state.todoList.map((itemInList) => {
      if (itemInList === this.item) {
        return { text: itemInList.text, completed: !itemInList.completed };
      } else return itemInList;
    });

    return { todoList: newTodoList, filter: this.state.filter };
  }
}

export class NextFilterAction extends Action {
  reduce() {
    let newFilter = this.state.filter;

    switch (newFilter) {
      case Filter.showActive:
        newFilter = Filter.showCompleted;
        break;
      case Filter.showCompleted:
        newFilter = Filter.showAll;
        break;
      case Filter.showAll:
        newFilter = Filter.showActive;
        break;
      default:
        throw new Error("Unknown filter: " + newFilter);
    }

    return { todoList: this.state.todoList, filter: newFilter };
  }
}
