// A single todo item.
export class TodoItem {
  static readonly typeName = "TodoItem";

  constructor(public text: string, public completed: boolean = false) {}

  toggleCompleted() {
    return new TodoItem(this.text, !this.completed);
  }

  ifShows(filter: Filter) {
    return (
      filter === Filter.showAll ||
      (filter === Filter.showCompleted && this.completed) ||
      (filter === Filter.showActive && !this.completed)
    );
  }
}

// The list of all todo items.
export class TodoList {
  static readonly typeName = "TodoList";

  constructor(public readonly items: TodoItem[] = []) {}

  addTodoFromText(text: string): TodoList {
    const trimmedText = text.trim();
    const capitalizedText =
      trimmedText.charAt(0).toUpperCase() + trimmedText.slice(1);
    return this.addTodo(new TodoItem(capitalizedText));
  }

  addTodo(newItem: TodoItem): TodoList {
    if (newItem.text === "" || this.ifExists(newItem.text)) return this;
    else return new TodoList([newItem, ...this.items]);
  }

  ifExists(text: string): boolean {
    return this.items.some(
      (todo) => todo.text.toLowerCase() === text.toLowerCase()
    );
  }

  removeTodo(item: TodoItem): TodoList {
    return new TodoList(
      this.items.filter((itemInList) => itemInList !== item)
    );
  }

  removeCompleted(): TodoList {
    return new TodoList(
      this.items.filter((itemInList) => !itemInList.completed)
    );
  }

  toggleTodo(item: TodoItem): TodoList {
    const newTodos = this.items.map((itemInList) =>
      itemInList === item ? item.toggleCompleted() : itemInList
    );
    return new TodoList(newTodos);
  }

  isEmpty() {
    return this.items.length === 0;
  }

  countCompleted(): number {
    return this.items.filter((item) => item.completed).length;
  }

  *[Symbol.iterator]() {
    for (let i = 0; i < this.items.length; i++) {
      yield this.items[i];
    }
  }

  toString() {
    return `TodoList{${this.items.join(",")}}`;
  }

  static empty: TodoList = new TodoList();
}

export enum Filter {
  showAll = "Showing ALL",
  showCompleted = "Showing COMPLETED",
  showActive = "Showing ACTIVE",
}

// The app state
export class State {
  static readonly typeName = "State";

  todoList: TodoList;
  readonly filter: Filter;

  constructor({
    todoList,
    filter,
  }: {
    todoList: TodoList;
    filter: Filter;
  }) {
    this.todoList = todoList;
    this.filter = filter;
  }

  withTodoList(todoList: TodoList): State {
    return new State({ todoList: todoList, filter: this.filter });
  }

  withFilter(filter: Filter): State {
    return new State({ todoList: this.todoList, filter: filter });
  }

  static initialState: State = new State({
    todoList: TodoList.empty,
    filter: Filter.showAll,
  });
}
