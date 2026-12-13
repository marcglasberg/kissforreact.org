import React, { lazy, Suspense } from 'react';
import BrowserOnly from '@docusaurus/BrowserOnly';

const Playground = lazy(() => import('./Playground'));

export default function KissExample(props) {
  const placeholder = <div style={{ minHeight: 450 }}>Loading example…</div>;
  return (
    <BrowserOnly fallback={placeholder}>
      {() => (
        <Suspense fallback={placeholder}>
          <Playground {...props} />
        </Suspense>
      )}
    </BrowserOnly>
  );
}
