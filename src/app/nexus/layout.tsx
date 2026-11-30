import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Nexus OS | Restricted Access',
  description: 'Restricted administrative console.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
    nosnippet: true,
    noimageindex: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      'max-video-preview': -1,
      'max-image-preview': 'none',
      'max-snippet': -1,
    },
  },
  other: {
    robots: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    googlebot: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    bingbot: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    slurp: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    duckduckbot: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    baiduspider: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    yandexbot: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    facebookexternalhit: 'noindex, nofollow',
    twitterbot: 'noindex, nofollow',
  },
};

export default function NexusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <head>
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
        <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
        <meta name="bingbot" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
      </head>
      {children}
    </>
  );
}
