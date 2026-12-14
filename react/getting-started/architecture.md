---
sidebar_position: 1.5
pagination_next_link:
  title: Tutorial
  permalink: /react/category/tutorial
---

import ArchitectureDiagram from '@site/static/img/architecture.svg';

# Architecture

When you scroll to the bottom of
the [Rick and Morty app](https://rick-and-morty-example.expo.app/),
another page of characters appears. How does the list grow without the screen knowing
anything
about GraphQL?

The screen **dispatches an action**. The action asks a **dependency** for the next page,
then updates the **state** in the store. React renders the new cards.

<section className="architecture-flow">

<ArchitectureDiagram role="img" aria-label="Ten steps from reading state and dispatching an action to loading data and rendering the updated list. Each numbered arrow is explained below." />

&nbsp;

## Follow a page request

1. **Select the
   data.** [HomeScreen](https://github.com/marcglasberg/rick-and-morty-example/blob/main/src/features/cards/ui/HomeScreen.tsx)
   selects the pages of cards it needs from the store.

   ```tsx
   const cardList = useSelect((state: State) => state.cardList);
   ```

2. **Render the list.** The store returns the current pages immediately to the UI.
   The screen displays the cards it already has.

3. **Request more cards.** When you scroll near the end of the list, the screen dispatches
   the [FetchCardPages](https://github.com/marcglasberg/rick-and-morty-example/blob/main/src/features/cards/fetch-card-pages-action.ts)
   action.

   ```tsx
   dispatch(new FetchCardPages('next'));
   ```

4. **Show progress.** The UI can tell when the action is running. There's no need to add
   a loading flag to the app state.

   ```tsx
   const isLoading = useIsWaiting(FetchCardPages);
   ```

5. **Call a dependency.** The action uses `this.deps` to request the next page of cards.

   ```ts
   const cardsPage = await this.deps.loadCardsPage({ pageNumber });
   ```

6. **Query the API.**
   [RealDependencies](https://github.com/marcglasberg/rick-and-morty-example/blob/main/src/core/dependencies/real-dependencies.ts)
   sends a GraphQL query to the Rick and Morty API. This dependency was
   [chosen and injected](https://github.com/marcglasberg/rick-and-morty-example/blob/main/src/core/dependencies/create-dependencies.ts)
   when the store was created.

7. **Read the response.** The dependency converts each character in the response into
   a `Card`. Only the dependency needs to know the shape of the GraphQL response.

8. **Return the page.** The action receives a `CardsPage` containing the cards on that
   page, the total number of cards, and the total number of pages.

9. **Update the state.** The action appends the new page to `cardList` and returns
   a new state. The store replaces its current state with the new one.

   ```ts
   return state.copy({ cardList });
   ```

10. **Display the new cards.** The value selected in step 1 has changed, so React
    renders the list again with the new cards at the end.

</section>

## What if the change is local?

When you tap the heart icon on a card, the UI dispatches a
[ToggleLike](https://github.com/marcglasberg/rick-and-morty-example/blob/main/src/features/cards/toggle-like-action.ts)
action. The action updates the state locally, skipping steps 5–8 above.

## Testing without a server

To test pagination, supply a [fake dependency](/react/miscellaneous/dependency-injection)
that returns a known page of cards. Dispatch the same action and check the resulting
state. You can test what happens on the last page without scrolling through the list
or calling the API.

[See the test for loading the last page](https://github.com/marcglasberg/rick-and-morty-example/blob/main/__tests__/fetch-card-pages-action.test.ts#L58-L72)

## Try it yourself

- **Scroll near the end of the list** to load more characters. 
- **Tap a heart** to like a character. 

<div className="architecture-demo">
  <iframe
    title="Rick and Morty example app"
    src="https://rick-and-morty-example.expo.app/?embed=true"
    loading="lazy"
  />
</div>

[Open full app](https://rick-and-morty-example.expo.app/) · [View source on GitHub](https://github.com/marcglasberg/rick-and-morty-example)
