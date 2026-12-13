import React, { useState } from 'react';
import { SandpackProvider, SandpackLayout, SandpackCodeEditor, SandpackPreview } from '@codesandbox/sandpack-react';
import { useColorMode } from '@docusaurus/theme-common';
import styles from './styles.module.css';
import site from '@site/package.json';

const { dependencies, devDependencies } = site;

const sources = require.context('!!raw-loader!@site/examples', true, /\.(tsx?|css)$/);
const setup = {
  dependencies: {
    react: dependencies.react,
    'react-dom': dependencies['react-dom'],
    'kiss-for-react': dependencies['kiss-for-react'],
  },
  devDependencies: {
    typescript: devDependencies.typescript,
    '@types/react': devDependencies['@types/react'],
    '@types/react-dom': devDependencies['@types/react-dom'],
  },
};

export default function Playground({ name, view = 'split' }) {
  const { colorMode } = useColorMode();
  const prefix = './' + name + '/';
  const files = Object.fromEntries(
    sources.keys().filter(path => path.startsWith(prefix))
      .map(path => ['/' + path.slice(prefix.length), sources(path).default])
  );

  const [mode, setMode] = useState(view);
  const [revision, setRevision] = useState(0);

  if (!files['/App.tsx']) throw new Error('Unknown Kiss example: ' + name);

  return (
    <section className={styles.example} aria-label="Interactive example">
      <div className={styles.toolbar}>
        {Object.entries({ editor: 'Code', split: 'Both', preview: 'Preview' }).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
        <button type="button" onClick={() => setRevision(n => n + 1)}>Reset code</button>
      </div>
      <SandpackProvider
        key={revision}
        template="react-ts"
        theme={colorMode}
        customSetup={setup}
        files={files}
        options={{ activeFile: '/App.tsx', visibleFiles: Object.keys(files), initMode: 'lazy' }}>
        <SandpackLayout className={styles.layout} data-view={mode}>
          <SandpackCodeEditor showLineNumbers wrapContent />
          <SandpackPreview />
        </SandpackLayout>
      </SandpackProvider>
    </section>
  );
}
