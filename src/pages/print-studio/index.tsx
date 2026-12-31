/* eslint-disable i18next/no-literal-string -- The print editor uses English controls alongside Albanian book content. */
import dynamic from 'next/dynamic';
import Head from 'next/head';

const Studio = dynamic(() => import('@/components/PrintStudio'), { ssr: false });

export default function PrintStudioPage() {
  return (
    <>
      <Head>
        <title>Quran Print Studio</title>
        <link
          rel="icon"
          type="image/svg+xml"
          sizes="any"
          href="/fonts/quran/hafs/Quran-Print-Studio-Icon-Gold.svg"
        />
        <meta name="robots" content="noindex" />
      </Head>
      <Studio />
    </>
  );
}
