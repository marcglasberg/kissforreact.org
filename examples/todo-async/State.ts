// A single todo item.
export class TodoItem {
  constructor(public text: string, public completed: boolean = false) {}

  toggleCompleted() {
    return new TodoItem(this.text, !this.completed);
  }
}

// The list of all todo items.
export class TodoList {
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

  toggleTodo(item: TodoItem): TodoList {
    const newTodos = this.items.map((itemInList) =>
      itemInList === item ? item.toggleCompleted() : itemInList
    );
    return new TodoList(newTodos);
  }

  isEmpty() {
    return this.items.length === 0;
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

// The app state
export class State {
  todoList: TodoList;

  constructor({ todoList }: { todoList: TodoList }) {
    this.todoList = todoList;
  }

  withTodoList(todoList: TodoList): State {
    return new State({ todoList: todoList || this.todoList });
  }

  static initialState: State = new State({ todoList: TodoList.empty });
}
