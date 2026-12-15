---
sidebar_position: 1.5
---

# Immer

If your state is made of [plain JavaScript objects](../tutorial/plain-javascript-obj), you
can optionally use [Immer](https://immerjs.github.io/immer/) right
inside action [reducers](./actions-and-reducers). Kiss needs no special setup.

## Usage

Install Immer with `npm install immer`. Then use
[`produce`](https://immerjs.github.io/immer/produce/) to make the change.

Let's set the balance of a user's account to $21. We'll use whole dollars
to keep the example simple.

```ts
import { produce } from 'immer';
import { KissAction } from 'kiss-for-react';

type State = {
  user: { assets: { account: { balance: number } } };
};

class SetBalance extends KissAction<State> {
  constructor(readonly balance: number) { super(); }

  reduce() {
    return produce(this.state, draft => {
      draft.user.assets.account.balance = this.balance;
    });
  }
}
```

You change the draft, and Immer copies the parts that changed and returns the next
state. The original state stays untouched. That's handy for a one-off edit
several levels deep.

## Is this better than using state classes?

Kiss supports both plain JavaScript objects and immutable classes equally well. The choice
is entirely yours.

However, because Kiss is designed for AI agents, I personally **recommend using immutable
classes without Immer**.

Suppose you use classes for `State`, `User`, `Assets` and `Account`.
Here's one way to set the balance to $21 that I'd avoid.

```ts
const state = this.state;

return state.copy({
  user: state.user.copy({
    assets: state.user.assets.copy({
      account: state.user.assets.account.copy({ balance: 21 }),
    }),
  }),
});
```

But if you keep writing four levels of `copy()` calls in your reducers,
I'd say you're missing one of the best reasons to use classes in Kiss: encapsulation.

I'd give `User` a `withBalance()` method. Now the reducer only needs to know
whose balance to update.

```ts
const state = this.state;

return state.copy({
  user: state.user.withBalance(21), // Much simpler!
});
```

Where does the copying go? Each class handles its own part.

```ts
// In User
withBalance(balance: number): User {
  return this.copy({ assets: this.assets.withBalance(balance) });
}

// In Assets
withBalance(balance: number): Assets {
  return this.copy({ account: this.account.withBalance(balance) });
}
```

You still write the copying code, but you write it once. You can test
`user.withBalance(21)` without a store or a React component.

There's no need to add `state.withBalance()` and hundreds of other methods to
the top-level `State`. If you later move the account from `user.assets.account`
to `user.account`, you can update `User.withBalance()`. The reducers
stay the same.

## How about business rules?

Suppose this account must never have a **negative balance**.
Would Immer complain about this line?

```ts
draft.user.assets.account.balance = -1;
```

No. On a plain object, it's a valid assignment. One way to enforce the rule
is to check the balance in the reducer, before calling `produce()`:

```ts
import { produce } from 'immer';
import { KissAction, UserException } from 'kiss-for-react';

class SetBalance extends KissAction<State> {
  constructor(readonly balance: number) { super(); }

  reduce() {
    // Must check
    if (this.balance < 0)
      throw new UserException('Balance cannot be negative.');

    // State is a plain JS object
    return produce(this.state, draft => {
      draft.user.assets.account.balance = this.balance;
    });
  }
}
```

Now `SetBalance` rejects `-1`. But what if another action deducts a fee
from the same account? You can put the check in a shared function,
but both actions have to remember to call it.

With classes, you can put the rule in the `Account` constructor.

```ts
class Account {
  constructor(readonly balance: number) {
    if (balance < 0)
      throw new UserException('Balance cannot be negative.');
  }

  copy({ balance = this.balance }: { balance?: number }): Account {
    return new Account(balance);
  }

  withBalance(balance: number): Account {
    return this.copy({ balance });
  }
}
```

Why check in the constructor? Now even someone who calls
`account.copy({ balance: -1 })` directly gets the same
[`UserException`](./user-exceptions). If the reducer throws, Kiss keeps the
previous state.

Here's the same `SetBalance` action with state classes.
The reducer no longer needs to check the balance:

```ts
class SetBalance extends KissAction<State> {
  constructor(readonly balance: number) { super(); }

  reduce() {
    // State is a class instance
    return this.state.copy({
      user: this.state.user.withBalance(this.balance),
    });
  }
}
```

## Complex state changes

The state changes exemplified above are very simple, but in real life things are
a lot more complex. Suppose the user wants to transfer $20 and there's a $2 fee,
and suppose accounts have multiple balances that can hold different currencies.

Should the reducer have to know how to calculate all this?
With classes, it doesn't:

```ts
const newAccount = account.transfer({ amount: 20, fee: 2, currency: "USD" });
```

Only `Account` needs to know how to handle and transfer with different currencies and
balances. It can be quite complex, but it's all hidden!
Since `Account` is immutable and pure, `account.transfer()` and all other account methods
can easily be unit tested without a store.

Here's how simple a `Transfer` action can be:

```ts
type TransferDetails = { amount: number; fee: number; currency: string; };

class Transfer extends KissAction<State> {
  constructor(readonly details: TransferDetails) { super(); }

  reduce() {
    return this.state.copy({
      user: this.state.user.transfer(this.details),
    });
  }
}

store.dispatch(
  new Transfer({ amount: 20, fee: 2, currency: "USD" })
);
```

## Why not Immer with classes?

You can [use classes with Immer](https://immerjs.github.io/immer/complex-objects/).

But Immer skips the constructor when it copies a class instance, so
`draft.balance = -1` can bypass our check. A method written to change a
draft can also mutate the original account if you call it outside `produce()`.

With our immutable `Account`, calling `account.withBalance(-1)` always runs
the constructor, throws a `UserException` and leaves the account untouched.

Immer makes immutable updates easier for human developers to write by hand (less typing,
less repetitive code).
But AI agents are already very good at writing immutable classes,
and they don't find repetitive code tedious.

For an AI agent, writing a few extra methods is a small price to pay for encapsulation,
predictable behavior, and business rules that are enforced automatically.

In fact, encapsulation can make the agent's job easier. An agent writing a new action can
simply call `account.transfer(details)` without having to understand how balances,
currencies and fees are handled internally.

<hr></hr>

Now that we know how to create the store and the state,
let's see how to [make them available to your component tree](./provide-the-store).
