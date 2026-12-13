---
sidebar_position: 10
---

# Aborting dispatch or reduce

## `abortDispatch()`

Return `true` from `abortDispatch()` to prevent the action from running.
Kiss skips `before()`, `reduce()` and `after()`.

Suppose you're building a document editor. When a document is read-only,
the user can still open it, but can't change its title.

```ts
class RenameDocument extends Action {
  constructor(readonly title: string) { super(); }

  abortDispatch() {
    return this.state.isReadOnly;
  }

  reduce() {
    return this.state.copy({ title: this.title });
  }
}
```

### Creating a base action

If several actions edit the document, put the check in a
[base action](./base-action-with-common-logic).

```ts
abstract class EditDocument extends Action {
  abortDispatch() {
    return this.state.isReadOnly;
  }
}

class RenameDocument extends EditDocument {
  constructor(readonly title: string) { super(); }

  reduce() {
    return this.state.copy({ title: this.title });
  }
}

class ClearDocument extends EditDocument {
  reduce() {
    return this.state.copy({ text: '' });
  }
}
```

Both actions now skip read-only documents. Actions that only display the
document can still extend `Action` directly.

## `abortReduce()`

Return `true` from `abortReduce(newState)` to discard the reducer's result.
Kiss keeps the current state and still calls `after()`.

Kiss calls `abortReduce()` only when the reducer proposes a state change.
It skips this check if `reduce()` throws, returns `null` or returns the same state.

Suppose the editor loads comments for document A. While the request is in
progress, the user opens document B. When the comments arrive, `abortReduce()`
can prevent them from appearing on document B.

```ts
class LoadComments extends Action {
  async reduce() {
    const comments = await api.getComments(this.initialState.documentId);
    return (state: State) => state.copy({ comments });
  }

  abortReduce(newState: State) {
    return newState.documentId !== this.initialState.documentId;
  }
}
```

`this.initialState.documentId` identifies the document that was open when the
action started. If the proposed state has a different document ID, Kiss
discards the comments.
