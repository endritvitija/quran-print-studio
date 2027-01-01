import { Html, Head, Main, NextScript } from 'next/document';

// Both routes mount the client-only editor. Resolve its saved preference before
// the browser paints the empty canvas, even when local storage is unavailable.
const bootstrap = `(function(){
  var theme;
  try { theme = JSON.parse(localStorage.getItem('studio-ui-theme')) } catch {}
  var dark = theme === 'Dark' || (theme !== 'Light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.studioTheme = dark ? 'dark' : 'light'
})()`;

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <style>{'html[data-studio-theme=dark]{background:#1e1e1e;color-scheme:dark}'}</style>
        <script dangerouslySetInnerHTML={{ __html: bootstrap }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
