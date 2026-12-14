---
sidebar_position: 1
sidebar_label: Install and set up
slug: /intro
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Getting Started

Kiss (Keep It Simple State) is a state management package for React, built for AI agents:

- Helps the AI write well-structured code, separating business logic and UI
- Forces generated code to be predictable, testable, and maintainable
- Comes with a linter that enforces good practices without spending tokens
- Promotes less token usage, saving money!
- For the human: Final code is easy to read and understand

Two AI coding agents explain, in their own words, what they think of Kiss:

* <img src="/img/claude.svg" alt="Claude" width="20" height="20" style={{verticalAlign:
  'middle', marginRight:
  '0.4rem'}} />[Claude's opinion about Kiss](./claude-opinion-kiss.md)
* <img src="/img/openai.svg" alt="OpenAI" width="20" height="20" className=
  "invert-in-dark" style={{verticalAlign: 'middle', marginRight:
  '0.4rem'}} />[Codex's opinion about Kiss](./codex-opinion-kiss.md)

Created by [Marcelo Glasberg](https://glasberg.dev/)
([GitHub](https://github.com/marcglasberg), [LinkedIn](https://www.linkedin.com/in/marcglasberg/)).

## Installation

<Tabs>
<TabItem value="npm" label="npm">

```npm
npm install kiss-for-react
```

</TabItem>
<TabItem value="yarn" label="yarn">

```yarn
yarn add kiss-for-react
```

</TabItem>
</Tabs>

## Setting up your AI agent

In an existing Kiss project, your agent can learn from the code you already have.
In a new project, give it the docs, a linter, and an example to follow.

### 1. Give it the docs {#docs}

All the Kiss documentation is available as a single file, made for AI agents:

**`https://kissforreact.org/kiss-state-management-docs.md`**

Tell your agent to read it. For example:

> *"Read https://kissforreact.org/kiss-state-management-docs.md and help me build a todo
> app
> with Kiss."*

The agent then has the complete API, the tutorial, the examples, and the recommended
structure, and can give specific and accurate answers instead of generic React.

### 2. Install the linter {#linter}

The [eslint-plugin-kiss-for-react](https://www.npmjs.com/package/eslint-plugin-kiss-for-react)
package is an ESLint plugin for Kiss. It checks for style issues, and also for mistakes
that
compile fine but fail at runtime. It's useful both for people and for AI coding agents.

* Meant primarily for **AI agents**, like **Claude Code**, **Codex**, and **Gamini**. The
  agent runs `npx eslint`, reads the errors, and fixes them, without spending tokens on
  guessing.
* For you, it shows lint errors and apply quick fixes if you are using an IDE.

To install it, ask your agent:

> *"Install the eslint-plugin-kiss-for-react package from npm,
> following all the steps in its README."*

See [Linter rules](../linter.md) on this website for a summary of all rules, 
or read the [plugin README](https://github.com/marcglasberg/kiss-for-react/tree/main/eslint-plugin#install)
for all the details.

### 3. Give it an example codebase {#example}

You can [run the Rick and Morty app](https://rick-and-morty-example.expo.app/) and
[explore its source code](https://github.com/marcglasberg/rick-and-morty-example)
to see how a simple Kiss project is organized.

Ask your agent to use it as a reference:

> *"Read the README and explore the code
> at https://github.com/marcglasberg/rick-and-morty-example.
> Follow one feature from the UI through the action to the state update, and look at
> how it's tested. Use that example to organize my app. Adapt the parts that fit
> and leave out anything my app doesn't need."*

<hr></hr>

Next, let's see how the different parts of a Kiss application work together.
