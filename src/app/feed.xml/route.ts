import { getSortedPostsData } from '@/lib/posts';

export const dynamic = 'force-static';

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const posts = await getSortedPostsData();
  const siteUrl = 'https://blog.adhi.is-a.dev';

  const items = posts
    .map((post) => {
      const pubDate = post.date ? new Date(post.date) : new Date();
      const safeDate = Number.isNaN(pubDate.getTime()) ? new Date() : pubDate;
      return `    <item>
      <title>${escapeXml(post.title || post.slug)}</title>
      <link>${siteUrl}/${encodeURIComponent(post.slug)}</link>
      <guid isPermaLink="true">${siteUrl}/${encodeURIComponent(post.slug)}</guid>
      <description>${escapeXml(post.excerpt || '')}</description>
      <pubDate>${safeDate.toUTCString()}</pubDate>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Adarsh B A | Engineering Journal</title>
    <link>${siteUrl}</link>
    <description>Deep dives into System Architecture, Scalability, Distributed Systems, and Modern Frontend Engineering.</description>
    <language>en-us</language>
    <atom:link href="${siteUrl}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
}
