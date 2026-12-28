import { MetadataRoute } from 'next';
export const dynamic = "force-static";
import { getSortedPostsData } from '@/lib/posts';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getSortedPostsData();
  
  const postUrls = posts.map((post) => {
    const parsed = post.date ? new Date(post.date) : new Date();
    const lastModified = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    return {
      url: `https://blog.adhi.is-a.dev/${post.slug}`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    };
  });

  return [
    {
      url: 'https://blog.adhi.is-a.dev',
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: 'https://blog.adhi.is-a.dev/llms.txt',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...postUrls,
  ];
}
