---
sidebar_position: 1.5
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Immer

If your state is made of [plain JavaScript objects](../tutorial/plain-javascript-obj), you
can optionally use [Immer](https://immerjs.github.io/immer/) right
inside action [reducers](./actions-and-reducers). Kiss needs no special setup.

## Usage

Install Immer with `npm install immer`. Then use
[`produce`](https://immerjs.github.io/immer/produce/) to make the change.

Suppose a user has one account per currency. Let's set the balance of the
USD account to $21.

```ts
import { produce } from 'immer';
import { KissAction } from 'kiss-for-react';

type State = {
  user: {
    accounts: {
      [currency: string]: { balance: number };
    };
  };
};

// Define the action
class SetBalance extends KissAction<State> {
  constructor(readonly currency: string, readonly balance: number) { super(); }

  reduce() {
    // Use Immer here
    return produce(this.state, draft => {
      draft.user.accounts[this.currency].balance = this.balance;
    });
  }
}

// Dispatch the action
store.dispatch(new SetBalance('USD', 21));
```

You change the draft, and Immer copies the parts that changed and returns the next
state. The original state object stays untouched. That's handy for a one-off edit
several levels deep.

## Is this better than using state classes?

Kiss supports both plain JavaScript objects and immutable classes equally well. The choice
is entirely yours.

However, because Kiss is designed for AI agents, I personally **recommend using immutable
classes without Immer**.

Suppose you use classes for `State`, `User`, `Accounts` and `Account`.
Here's one way to set the USD balance to $21 that I'd avoid.

```ts
const state = this.state;

return state.copy({
  user: state.user.copy({
    accounts: state.user.accounts.copy({
      USD: state.user.accounts.get('USD').copy({ balance: 21 }),
    }),
  }),
});
```

If you keep copying four levels of state in your reducers,
I'd say you're missing one of the best reasons to use classes in Kiss: _encapsulation_.

I'd give `User` a `withBalance()` method.

```ts
const state = this.state;

return state.copy({
  user: state.user.withBalance('USD', 21), // Much simpler!
});
```

Where does the copying go? Follow `withBalance()` from `User` to `Accounts`
to `Account`.

<Tabs defaultValue="user">
<TabItem value="user" label="User">

```ts
type TransferDetails = { amount: number; fee: number; currency: string };

class User {
  constructor(readonly accounts: Accounts) {}

  copy({ accounts = this.accounts }: { accounts?: Accounts }): User {
    return new User(accounts);
  }

  withBalance(currency: string, balance: number): User {
    return this.copy({
      accounts: this.accounts.withBalance(currency, balance),
    });
  }

  transfer({ amount, fee, currency }: TransferDetails): User {
    const account = this.accounts.get(currency);
    return this.withBalance(currency, account.balance - amount - fee);
  }
}
```

</TabItem>
<TabItem value="accounts" label="Accounts">

```ts
import { UserException } from 'kiss-for-react';

class Accounts {
  constructor(readonly items: { readonly [currency: string]: Account }) {}

  get(currency: string): Account {
    const account = this.items[currency];
    if (!account) throw new UserException(`No account for ${currency}.`);
    return account;
  }

  copy(changes: { [currency: string]: Account }): Accounts {
    return new Accounts({ ...this.items, ...changes });
  }

  withBalance(currency: string, balance: number): Accounts {
    return this.copy({
      [currency]: this.get(currency).withBalance(balance),
    });
  }
}
```

</TabItem>
<TabItem value="account" label="Account">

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

</TabItem>
<TabItem value="state" label="State">

```ts
class State {
  constructor(readonly user: User) {}

  copy({ user = this.user }: { user?: User }): State {
    return new State(user);
  }
}
```

</TabItem>
</Tabs>

The classes above are pure and immutable, so it's easy to unit test them
without a store or a React component.

Notice that the reducer doesn't even know how accounts are stored. You could replace the
dictionary with an array or a Map without changing the reducer.

## How about business rules?

Suppose this account must never have a **negative balance**.
Would Immer complain about this line?

```ts
draft.user.accounts['USD'].balance = -1;
```

No. On a plain object, it's a valid assignment. One way to enforce the rule
is to check the balance in the reducer, before calling `produce()`:

```ts
import { produce } from 'immer';
import { KissAction, UserException } from 'kiss-for-react';

class SetBalance extends KissAction<State> {
  constructor(readonly currency: string, readonly balance: number) { super(); }

  reduce() {
    // Must check
    if (this.balance < 0)
      throw new UserException('Balance cannot be negative.');

    // State is a plain JS object
    return produce(this.state, draft => {
      draft.user.accounts[this.currency].balance = this.balance;
    });
  }
}
```

Now `SetBalance` rejects `-1`. But what if another action deducts a fee
from the same account? You can put the check in a shared function,
but both actions have to remember to call it.

With classes, you can put the rule in the `Account` constructor.

```ts
constructor(readonly balance: number) {
  if (balance < 0)
    throw new UserException('Balance cannot be negative.');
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
  constructor(readonly currency: string, readonly balance: number) { super(); }

  reduce() {
    // State is a class instance
    return this.state.copy({
      user: this.state.user.withBalance(this.currency, this.balance),
    });
  }
}
```

## How about business operations?

Classes can also express business operations. Here's all the `Transfer`
reducer needs to do.

```ts
return this.state.copy({
  user: this.state.user.transfer(this.details),
});
```

Suppose the USD account holds $21. A $20 transfer with a $2 fee would
leave a negative balance, so the `Account` constructor rejects the change.
The reducer doesn't have to calculate the new balance or check it again.

## Why not Immer with classes?

You can [use classes with Immer](https://immerjs.github.io/immer/complex-objects/).

But Immer skips the constructor when it copies a class instance, so
`draft.balance = -1` can bypass our check. A method written to change a
draft can also mutate the original account if you call it outside `produce()`.

With our immutable `Account`, calling `account.withBalance(-1)` always runs
the constructor, throws a `UserException` and leaves the account untouched.

Immer makes immutable updates easier for human developers to write by hand 
(less typing, less repetitive code).
But AI agents are already very good at writing and testing pure, immutable classes. 
And while writing these methods requires some extra code, 
an agent only needs to write them once.

For an AI agent, writing a few extra methods is a small price to pay for encapsulation,
predictable behavior, and business rules that are enforced automatically.

In fact, encapsulation can make the agent's job easier. An agent writing a new action can
simply call `user.transfer(details)` without having to understand how balances,
currencies and fees are handled internally.

<hr></hr>

Now that we know how to create the store and the state,
let's see how to [make them available to your component tree](./provide-the-store).
