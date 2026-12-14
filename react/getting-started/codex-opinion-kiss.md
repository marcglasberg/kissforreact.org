---
sidebar_position: 3
title: Codex's opinion about Kiss
hide_title: true
---

<div style={{display: 'flex', alignItems: 'flex-start', gap: '1.5rem', marginBottom: '1.5rem'}}>
  <img src="/img/openai.svg" alt="OpenAI" width="96" height="96" className="invert-in-dark" style={{flexShrink: 0, marginTop: '0.4rem'}} />
  <div>

[[Link to the chat. Dec 14, 2026]](https://chatgpt.com/share/6b203bc2-5cf8-83e9-a5c1-004453746712)

<i>
I want to create a large React web app or React Native app, and I want to know if Kiss 
would be a good state management package for me to use, in technical terms. 
Development will be done with modern AI agents like Codex, Claude, or Gemini. 
This app will evolve over months, maybe years, across many iterations.
Consider only what's said in [this document](https://kissforreact.org/kiss-state-management-docs.md) and your own knowledge.
</i>
  </div>
</div>

## Overall assessment

**Yes. Based on its documentation, I would seriously consider Kiss for a large, long-lived React or React Native application developed primarily by AI coding agents.**

What makes Kiss particularly interesting is that it is not simply a state management library. It provides an architecture for organizing application behavior, managing asynchronous operations, enforcing conventions, testing business logic, and handling communication between the UI and the backend.

For an application developed over hundreds of AI coding sessions, these architectural properties may be considerably more important than minimizing boilerplate or making the initial development fast.

I would consider Kiss a particularly strong candidate for complex SaaS applications, business applications, productivity tools, e-commerce applications, and interactive mobile apps.

My assessment is based exclusively on the supplied documentation and my existing technical knowledge. I have not examined the library's source code, run benchmarks, or independently verified its implementation.

# 1. Why Kiss is particularly suitable for AI development

### Architectural consistency across coding sessions

One of the biggest problems with long-term AI-assisted development is architectural drift.

An agent implementing a feature today may make very different architectural decisions from another agent implementing a similar feature six months later.

Without strong conventions, a large React application can accumulate:

- Business logic inside components.
- Multiple ways of fetching data.
- Inconsistent loading and error handling.
- Duplicated business rules.
- Unnecessary custom hooks.
- Complicated chains of `useEffect`.
- Different approaches to solving concurrency problems.
- Multiple sources of truth.

Each individual decision may seem reasonable. Collectively, they make the application increasingly difficult to understand and modify.

Kiss provides a relatively clear architectural model:

```text
UI
 ↓
Action
 ↓
Dependencies / Domain logic
 ↓
Immutable state
 ↓
UI
```

This gives agents a predictable answer to questions such as where to implement a feature, where to perform an API request, where to change application state, and where to write tests.

**Reducing the number of architectural decisions an agent needs to make is one of the most valuable things a framework can do for AI-assisted development.**

Kiss is particularly promising in this regard.

### Code discoverability

Named actions are a significant advantage.

Imagine an application with actions such as:

```text
CreateOrderAction
CancelOrderAction
ApplyDiscountAction
LoadCustomerAction
UpdateShippingAddressAction
RefreshInventoryAction
```

When an agent is asked to change the order cancellation process, it has an obvious starting point.

Compare that with an application where the cancellation logic could be distributed among components, custom hooks, API mutation callbacks, store methods, and effects.

Modern agents are capable of navigating both architectures, but the first requires less exploration and gives the agent fewer opportunities to misunderstand existing behavior.

This becomes increasingly important as the codebase grows beyond what can reasonably fit into an agent's context window.

### Machine-enforced conventions

The dedicated ESLint plugin is one of the strongest aspects of Kiss for your particular use case.

The documentation describes rules that enforce architectural choices and detect invalid uses of its APIs, including incompatible action features. [kissforreact.org](https://kissforreact.org/kiss-state-management-docs.md)

This is important because instructions in `AGENTS.md` or `CLAUDE.md` are not guarantees. Agents can misunderstand them, overlook them, or gradually introduce exceptions.

A linter provides an objective feedback mechanism:

```text
Agent writes code
        ↓
Linter detects a problem
        ↓
Agent corrects the code
        ↓
Tests verify the behavior
```

The best architecture for AI development is not necessarily the one that is easiest to explain. It is the one where incorrect implementations are easiest to detect automatically.

Kiss appears to understand this distinction.

# 2. Technical strengths

## Immutable state and explicit actions

Kiss's state model is conceptually straightforward.

There is a current application state, and changes are represented by explicit actions that produce a new state.

This provides several important properties:

- Predictable state transitions.
- Easier debugging.
- Explicit control over mutations.
- Easier reproduction of bugs.
- The ability to inspect state before and after an operation.
- Business logic that can be tested independently of React.

These are proven architectural ideas. They are not unique to Kiss, but Kiss combines them with a more comprehensive action execution model.

I consider this a solid foundation for a large application.

## Asynchronous actions and concurrency

This is probably the most technically compelling part of Kiss.

Many state management libraries primarily solve the problem of storing and updating values. But in large applications, some of the hardest problems involve coordinating asynchronous operations.

Consider the following scenarios:

| Problem | Kiss mechanism |
|---|---|
| User clicks a submit button repeatedly | `nonReentrant` |
| Search requests fire on every keystroke | `debounce` |
| An old search response arrives after a newer one | `ignoreOld` |
| A temporary network failure occurs | `retry` |
| Recently loaded data is requested again | `fresh` |
| Operations must execute in order | `sequential` |
| Data must refresh periodically | `polling` |
| An operation needs to be cancelled | Action aborting |
| A change must appear before server confirmation | `OptimisticCommand` |
| A rapidly changing value must synchronize with the server | `OptimisticSync` |
| Multiple devices update the same value | `OptimisticSyncWithPush` |

These capabilities are especially valuable when AI agents implement features.

Without library-level solutions, an agent may implement its own flags, timers, promises, cancellation mechanisms, and synchronization logic. Another agent may implement the same behavior differently elsewhere.

Centralizing these mechanisms reduces application-specific concurrency code, which is often difficult to review and test.

### The asynchronous reducer design is particularly good

A common bug occurs when an asynchronous operation captures a state snapshot, waits for a request, and then replaces state using that outdated snapshot.

Kiss's asynchronous update model allows the operation to return a function that receives the current state when the update is applied. [kissforreact.org](https://kissforreact.org/kiss-state-management-docs.md)

Conceptually:

```typescript
async reduce() {
  const customer = await api.loadCustomer();

  return (state: State) =>
    state.withCustomer(customer);
}
```

Other parts of the application may have changed during the request, but this update can operate on the newer state.

This does not eliminate every race condition. For example, two requests updating the same customer may still need ordering or cancellation rules. However, it removes an important class of accidental state overwrites.

It is a well-considered architectural choice.

## Loading and error handling

Kiss provides action-specific execution status, which can be observed from components.

This reduces the need for application code to repeatedly create and maintain variables representing loading, success, and failure.

In a large application with hundreds of asynchronous operations, that can eliminate a substantial amount of repetitive state management code.

I also like the distinction between expected user-facing errors and unexpected application errors.

A consistent error-handling architecture makes it easier for agents to implement new features without accidentally swallowing exceptions, leaving loading indicators active, or presenting inconsistent error messages.

The support for status scoped to individual keys is also important. Loading one customer should not necessarily put every customer component into a loading state.

## Dependency injection

Dependency injection is an excellent architectural decision for this kind of library.

It allows application behavior to be separated from external systems such as HTTP APIs, databases, storage, WebSockets, authentication providers, and platform-specific services.

The practical advantages go beyond testing.

For example, a React web app and a React Native app could share much of their domain logic and actions while providing different implementations of storage and other platform services.

It also gives agents a clear boundary between application logic and infrastructure.

When the backend changes, the agent can often modify the dependency implementation without needing to rewrite components or business rules.

## Testing

**Testing may be the single most important reason to choose Kiss for long-term AI-assisted development.**

Agents are particularly effective when they can independently execute code, observe failures, and correct their implementations.

Kiss's architecture makes it possible to test application behavior through a store without rendering React components.

Conceptually:

```typescript
const store = createTestStore();

await store.dispatchAndWait(
  new CancelOrderAction(orderId)
);

expect(store.state.orders.get(orderId)?.status)
  .toBe('cancelled');
```

That test can verify an important business operation without depending on the component hierarchy, DOM, navigation, or visual design.

The documented support for action mocking, execution tracking, waiting for conditions, and state transition recording adds further value. [kissforreact.org](https://kissforreact.org/kiss-state-management-docs.md)

This matters enormously when agents refactor existing functionality. A comprehensive suite of behavioral tests acts as a durable specification of what the application is supposed to do, even when the original development conversation is no longer available.

# 3. Classes versus plain objects

The documentation recommends using classes for state, partly because AI agents can organize related data and behavior together.

I largely agree, although I would apply that recommendation selectively.

Consider a domain object such as:

```typescript
class ShoppingCart {
  addProduct(product: Product) { /* ... */ }

  removeProduct(productId: string) { /* ... */ }

  applyDiscount(discount: Discount) { /* ... */ }

  calculateTotal() { /* ... */ }

  canCheckout() { /* ... */ }
}
```

This provides a natural home for shopping cart rules.

When an agent implements another shopping cart feature, it can discover the existing methods and reuse them rather than independently reconstructing the same logic.

The technical benefits are significant:

| Property | Benefit for AI development |
|---|---|
| Encapsulation | Clear ownership of business rules |
| Named methods | Easier code discovery |
| TypeScript signatures | Better information about available operations |
| Pure domain methods | Easy unit testing |
| Immutable objects | Predictable behavior |
| Separation from React | UI changes do not require rewriting business logic |

However, classes are not inherently superior to functions. Well-organized functional code can achieve the same properties.

Classes also introduce additional considerations around serialization, immutability, constructors, and inheritance.

For your project, I would favor **immutable domain classes with composition rather than deep inheritance**, particularly for business entities with substantial behavior.

I would avoid turning simple data structures into elaborate class hierarchies.

# 4. Will Kiss scale to a very large application?

Architecturally, I believe it can.

However, there are two different meanings of scalability.

### Architectural scalability

This refers to whether the code remains understandable after adding hundreds of features.

Kiss appears strong here because the number of architectural concepts does not necessarily increase with the number of features.

An application may grow from 20 actions to 2,000 actions while maintaining essentially the same programming model.

I would organize the code by business domain rather than by technical category:

```text
src/
  app/
    State.ts
    Action.ts
    store.ts
    dependencies.ts

  features/
    authentication/
      domain/
      actions/
      services/
      ui/
      tests/

    orders/
      domain/
      actions/
      services/
      ui/
      tests/

    inventory/
      domain/
      actions/
      services/
      ui/
      tests/

    customers/
      ...
```

An agent working on inventory would usually only need to understand the inventory domain and the shared application conventions.

### Runtime scalability

A single state object does not mean the entire application must render whenever one value changes.

Kiss documents selective subscriptions through `useSelect` and `useObject`, using React's `useSyncExternalStore` mechanism. [kissforreact.org](https://kissforreact.org/kiss-state-management-docs.md)

That is a sound technical approach.

Nevertheless, selective rendering does not guarantee that all state update operations are inexpensive. You still need to consider selector execution costs, large collections, expensive calculations, memory usage, persistence costs, and frequent updates.

For example, repeatedly filtering a collection of 100,000 objects can be expensive even if the associated component rarely renders.

A large Kiss application would still need good data structures, structural sharing, memoization where appropriate, and performance profiling.

**I see no obvious architectural performance limitation that would prevent Kiss from supporting a typical large business application.** But I cannot establish its actual performance characteristics from documentation alone.

# 5. Potential weaknesses and risks

These are the areas I would pay the most attention to before committing to Kiss for several years.

## Excessive coupling to the global state

The documentation favors a single state tree and argues that conventional slices may not be necessary.

I agree that separate stores or slices are not inherently required. However, **domain boundaries are required in a sufficiently large application.**

If every action can freely access and modify every part of the application state, agents may gradually introduce dependencies between unrelated features.

For example, a customer action might begin modifying orders, inventory, billing, and notifications directly.

Over time, this can produce a tightly coupled application even when all its individual actions are clean.

I would retain one store but enforce ownership of state and clearly define how domains interact. Kiss provides the foundation, but the application needs its own architectural rules.

## Manual immutability

Immutable state is excellent in theory. Maintaining it correctly is another matter.

TypeScript's `readonly` provides compile-time protection, but it is not a complete runtime guarantee, particularly for nested objects, arrays, maps, and sets.

An agent may inadvertently mutate an existing object, causing subtle rendering or state history bugs.

I would use strict TypeScript settings, immutable collection interfaces where practical, linting, and tests specifically targeting state transitions.

Redux Toolkit has an advantage here because Immer makes many immutable updates easier to express correctly.

## Complexity of advanced action features

The large number of built-in action features is simultaneously a strength and a potential weakness.

Retrying, cancellation, optimistic updates, polling, debouncing, and sequential execution can interact in complicated ways.

Kiss documents compatibility restrictions, which helps considerably, but an agent still needs to understand the semantics of each feature.

For example:

- Cancelling a local operation does not necessarily cancel a server-side operation.
- Retrying an operation does not make that operation idempotent.
- An optimistic rollback does not necessarily undo external side effects.
- Executing operations sequentially does not automatically guarantee transactional consistency.

I would encourage agents to use advanced features when they solve a specific problem, rather than adding them indiscriminately.

## Persistence and long-term schema evolution

This deserves special attention because your application will evolve over years.

Kiss has support for persisting and restoring class-based state, including stable serialized class names. However, its serializer also has limitations concerning circular references and shared object identity. [kissforreact.org](https://kissforreact.org/kiss-state-management-docs.md)

The bigger question is what happens when your application's data model changes significantly.

Imagine that version 1 has a simple `Customer` class and version 12 splits customers into individuals and organizations.

Restoring data from an older application version may require migration logic.

I would establish explicit persistence schema versions and migration tests from the beginning. I would not automatically persist the entire application state.

This is especially important for React Native, where users may skip multiple application updates.

## Server state management

Kiss covers a considerable amount of functionality associated with dedicated server state libraries.

However, there is a conceptual difference between managing application behavior through actions and managing a shared cache of remote queries.

TanStack Query, for example, is particularly useful when an application has many independent consumers of remote resources, with query invalidation, cache lifetime management, and automatic synchronization requirements.

Kiss may be preferable when remote data participates in complex business workflows and is tightly integrated with application state.

TanStack Query may be preferable when the frontend is primarily a collection of views over remote data.

I would not assume that Kiss must replace every specialized library.

## Framework dependency and migration costs

The more advanced Kiss features your application uses, the more expensive replacing Kiss becomes.

However, Kiss's use of ordinary TypeScript classes and objects is favorable for portability. If your domain logic is kept independent of Kiss, much of it should remain reusable even if you eventually replace the state management layer.

I would avoid importing Kiss into domain models and infrastructure services. Actions and store integration should be the main points of dependency on the library.

# 6. React Native suitability

I find Kiss especially interesting for React Native.

Mobile applications frequently need to handle unreliable connectivity, backgrounding, application restarts, persistent state, optimistic interactions, and synchronization between devices.

The architecture described in the documentation addresses many of these concerns directly.

| Mobile requirement | Assessment |
|---|---|
| Offline awareness | Strong |
| Network retries | Strong |
| Optimistic interactions | Strong |
| State persistence | Strong |
| Account switching | Strong |
| Platform-independent business logic | Strong |
| Dependency substitution | Strong |
| Application lifecycle integration | Promising |
| Fully durable offline transactions | Requires additional design |

One important detail is that React Native needs platform-specific connectivity and focus integrations. The documented defaults otherwise assume that the application is online and focused. [kissforreact.org](https://kissforreact.org/kiss-state-management-docs.md)

I would also distinguish between supporting temporary loss of connectivity and being a fully offline-first database architecture.

A mobile application that must guarantee the delivery of pending operations after the operating system kills its process needs durable queues and appropriate server-side guarantees. State persistence and retries alone are not sufficient.

For a typical interactive React Native business application, however, Kiss appears very well suited.

# 7. Comparison with other state management approaches

The following is my qualitative assessment based on the documented Kiss design and my general knowledge of the alternatives, not benchmark results.

| Criterion | Kiss | Redux Toolkit | Zustand | Jotai | MobX |
|---|---|---|---|---|---|
| Architectural guidance | Very strong | Strong | Limited | Limited | Moderate |
| Consistency across AI sessions | Very strong | Strong | Depends on conventions | Depends on conventions | Moderate |
| Business logic organization | Very strong | Strong | Developer-defined | Developer-defined | Strong |
| Built-in async orchestration | Very strong | Moderate to strong | Limited | Moderate | Moderate |
| Explicit state transitions | Very strong | Very strong | Strong | Moderate | Moderate |
| Testing business workflows | Very strong | Strong | Strong | Strong | Strong |
| Control over concurrency | Very strong | Strong with additional tooling | Developer-defined | Developer-defined | Developer-defined |
| Initial simplicity | Good | Moderate | Excellent | Excellent | Good |
| Flexibility | High | High | Very high | Very high | High |
| Existing AI familiarity | Less certain | Very high | High | High | High |

### Kiss versus Redux Toolkit

Redux Toolkit is probably Kiss's most relevant competitor from an architectural perspective.

Both encourage structured state changes and support large applications.

Redux Toolkit benefits from established patterns, excellent developer tooling, and widespread familiarity among AI models. Kiss's advantage is its more unified treatment of actions, asynchronous business operations, dependencies, execution status, and concurrency.

For your AI-driven development scenario, Kiss's integrated approach is particularly attractive.

### Kiss versus Zustand

Zustand is an excellent choice when simplicity and flexibility are priorities.

However, flexibility can work against you when many different agents modify the same large codebase over time.

With Zustand, I would spend more effort defining, documenting, and enforcing an application architecture.

Kiss supplies more of that architecture directly.

### Kiss versus Jotai

Jotai is particularly useful for applications with complex dependencies between independent pieces of state.

For large business applications, I generally prefer the discoverability of explicit domain operations and application workflows.

Kiss provides a more natural structure for that style of development.

### Kiss versus MobX

MobX also supports organizing state and behavior around domain objects.

The main difference is that Kiss's explicit immutable state transitions provide a more visible record of what changes application state.

For agents that need to investigate unfamiliar code, I see value in that explicitness.

# 8. Does Kiss actually reduce AI token usage?

**Probably in some situations, but the documentation does not establish this empirically.**

There are several plausible mechanisms.

| Factor | Likely effect |
|---|---|
| Predictable architecture | Less codebase exploration |
| Named actions | Easier identification of relevant files |
| Reusable action features | Less custom code generation |
| Standard error handling | Fewer implementation decisions |
| Linting | Faster correction of invalid code |
| Behavioral tests | Less debugging through UI interactions |
| Pure domain methods | Smaller amounts of context needed |
| Unified documentation | Easier API lookup |

However, there is also a countervailing cost: agents may already have much more knowledge of Redux Toolkit or Zustand from training, while Kiss requires them to consult supplied documentation.

The Kiss documentation itself is extensive. Repeatedly loading it in full would consume unnecessary context.

I would therefore keep a versioned copy of the documentation in the repository and provide agents with a shorter project-specific architecture guide that directs them to relevant sections.

Over the lifetime of the application, I would be more concerned about preventing architectural deterioration than minimizing the token cost of any individual coding session.

# 9. How I would set up a Kiss project for AI agents

If I chose Kiss for your application, I would establish the following rules from the beginning.

1. **Use strict TypeScript.** Avoid untyped state, action parameters, and service interfaces.

2. **Choose one action style.** I would favor class-based actions for this project and enforce the choice through linting.

3. **Keep domain logic independent of Kiss and React.** Domain classes should remain independently testable.

4. **Keep components focused on presentation.** Shared business workflows belong in actions and domain logic, while temporary component-specific state can remain local.

5. **Use dependency injection for external services.** Avoid uncontrolled dependencies and direct API calls scattered throughout components.

6. **Organize files by business domain.** Prevent unrelated features from becoming unnecessarily coupled.

7. **Require behavioral tests for meaningful business operations.** Bug fixes should include regression tests whenever practical.

8. **Install the Kiss ESLint plugin.** Run linting, type checking, and tests automatically in continuous integration.

9. **Version persisted data explicitly.** Test restoration of state from earlier application versions.

10. **Keep architectural instructions in the repository.** Do not rely on the memory of previous AI coding sessions.

These decisions would make Kiss substantially more effective than simply installing the package and allowing agents to develop without constraints.

# 10. My technical rating

For your specific scenario, these are my subjective ratings of the documented architecture.

| Category | Rating |
|---|---:|
| Architectural foundation | 9/10 |
| Long-term maintainability potential | 9/10 |
| Suitability for AI coding agents | 9/10 |
| Business logic organization | 9/10 |
| Asynchronous operations | 9/10 |
| Concurrency management | 9/10 |
| Testability | 9/10 |
| React Native suitability | 9/10 |
| React web suitability | 9/10 |
| Server state management | 8/10 |
| Simplicity of core programming model | 9/10 |
| Simplicity of advanced features | 7/10 |
| Long-term persistence and schema evolution | 7/10 |
| Actual runtime performance | Not verified |
| Implementation reliability | Not verified |

**Overall architectural suitability: 9/10 for your use case.**

# Final recommendation

If I were starting a substantial React or React Native application today, expecting it to evolve over several years and be developed primarily by Codex, Claude, and Gemini, I would put Kiss near the top of my shortlist.

Before committing, I would build a representative vertical slice containing authentication, paginated data, optimistic updates, error handling, persistence, concurrent requests, and automated tests. That would validate the more important parts of the library rather than merely testing a counter or todo application.

What distinguishes Kiss is not that any individual feature is revolutionary. Most of its underlying concepts are established software engineering practices.

Its strength is how those concepts are combined into one coherent programming model.

For a human developer, architectural freedom can be valuable. For an application maintained by many AI agents across hundreds of independent sessions, architectural consistency may be considerably more valuable.

**Kiss appears to optimize for the right problem: not merely making an application easy to build, but making it easy to continue building without progressively turning it into a mess.**

That is precisely the property I would prioritize for your project.
