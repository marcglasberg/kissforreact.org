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
  toggleCompleted: () => TodoItem;
  ifShows: (filter: Filter) => boolean;
}

const createTodoItem = (
  text: string,
  completed: boolean = false
): TodoItem => ({
  text,
  completed,
  toggleCompleted() {
    return createTodoItem(this.text, !this.completed);
  },
  ifShows(filter: Filter) {
    return (
      filter === Filter.showAll ||
      (filter === Filter.showCompleted && this.completed) ||
      (filter === Filter.showActive && !this.completed)
    );
  },
});

// The list of all todo items.
export interface TodoList {
  items: TodoItem[];
  addTodoFromText: (text: string) => TodoList;
  addTodo: (newItem: TodoItem) => TodoList;
  ifExists: (text: string) => boolean;
  removeTodo: (item: TodoItem) => TodoList;
  removeCompleted: () => TodoList;
  toggleTodo: (item: TodoItem) => TodoList;
  isEmpty: () => boolean;
  countCompleted: () => number;
  [Symbol.iterator]: () => IterableIterator<TodoItem>;
  toString: () => string;
}

const createTodoList = (items: TodoItem[] = []): TodoList => ({
  items,
  addTodoFromText(text: string) {
    const trimmedText = text.trim();
    const capitalizedText =
      trimmedText.charAt(0).toUpperCase() + trimmedText.slice(1);
    return this.addTodo(createTodoItem(capitalizedText));
  },
  addTodo(newItem: TodoItem) {
    if (newItem.text === "" || this.ifExists(newItem.text)) return this;
    else return createTodoList([newItem, ...this.items]);
  },
  ifExists(text: string) {
    return this.items.some(
      (todo) => todo.text.toLowerCase() === text.toLowerCase()
    );
  },
  removeTodo(item: TodoItem) {
    return createTodoList(
      this.items.filter((itemInList) => itemInList !== item)
    );
  },
  removeCompleted() {
    return createTodoList(
      this.items.filter((itemInList) => !itemInList.completed)
    );
  },
  toggleTodo(item: TodoItem) {
    const newTodos = this.items.map((itemInList) =>
      itemInList === item ? item.toggleCompleted() : itemInList
    );
    return createTodoList(newTodos);
  },
  isEmpty() {
    return this.items.length === 0;
  },
  countCompleted() {
    return this.items.filter((item) => item.completed).length;
  },
  *[Symbol.iterator]() {
    for (let i = 0; i < this.items.length; i++) {
      yield this.items[i];
    }
  },
  toString() {
    return `TodoList{${this.items.join(",")}}`;
  },
});

export enum Filter {
  showAll = "Showing ALL",
  showCompleted = "Showing COMPLETED",
  showActive = "Showing ACTIVE",
}

// The app state
export interface State {
  todoList: TodoList;
  filter: Filter;
  withTodoList: (todoList: TodoList) => State;
  withFilter: (filter: Filter) => State;
}

const createState = ({
  todoList,
  filter,
}: {
  todoList: TodoList;
  filter: Filter;
}): State => ({
  todoList,
  filter,
  withTodoList(todoList: TodoList) {
    return createState({ todoList: todoList, filter: this.filter });
  },
  withFilter(filter: Filter) {
    return createState({ todoList: this.todoList, filter: filter });
  },
});

// TodoListUtils.empty
export const TodoListUtils = {
  empty: createTodoList(),
};

// StateUtils.initialState
export const StateUtils = {
  initialState: createState({
    todoList: TodoListUtils.empty,
    filter: Filter.showAll,
  }),
};

let userExceptionDialog: ShowUserException = (exception, _count, next) => {
  let message = exception.title
    ? `${exception.title} - ${exception.message}`
    : exception.message;
  window.alert(message);
  next();
};

// We declare the store with its initial state.
const store = createStore<State>({
  initialState: StateUtils.initialState,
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
  const store = useStore();
  const filter = useSelect((state: State) => state.filter);

  return item.ifShows(filter) ? (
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
  let isDisabled = useSelect((state: State) => state.todoList.isEmpty());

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
    (state: State) => state.todoList.countCompleted() === 0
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

    if (this.state.todoList.ifExists(text)) {
      throw new UserException(`The item "${text}" already exists.`, {
        errorText: `Type something else other than "${text}"`,
      });
    }

    let newTodoList = this.state.todoList.addTodoFromText(text);
    return this.state.withTodoList(newTodoList);
  }
}

// Action to remove all todo items from the list.
export class RemoveAllTodosAction extends Action {
  reduce() {
    return this.state.withTodoList(TodoListUtils.empty);
  }
}

export class RemoveCompletedTodosAction extends Action {
  reduce() {
    return this.state
      .withTodoList(this.state.todoList.removeCompleted())
      .withFilter(Filter.showAll);
  }
}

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
    let newTodoList = this.state.todoList.toggleTodo(this.item);
    return this.state.withTodoList(newTodoList);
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

    return this.state.withFilter(newFilter);
  }
}
