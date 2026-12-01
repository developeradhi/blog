import { getPostData, getSortedPostsData } from "@/lib/posts";
import { notFound } from "next/navigation";
import PostViewerClient from "@/components/PostViewerClient";

// Required for Next.js static export
export async function generateStaticParams() {
  const posts = await getSortedPostsData();
  if (!posts || posts.length === 0) {
    return [{ slug: 'empty-database-fallback' }];
  }
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const postData = await getPostData(resolvedParams.slug);
  if (!postData) return { title: "Post Not Found | Adarsh B A" };

  const url = `https://blog.adhi.is-a.dev/${postData.slug}`;

  return {
    title: `${postData.title} | Adarsh B A`,
    description: postData.excerpt,
    authors: [{ name: "Adarsh B A", url: "https://adhi.is-a.dev" }],
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${postData.title} | Adarsh B A`,
      description: postData.excerpt,
      url,
      type: "article",
      publishedTime: postData.date,
      authors: ["Adarsh B A"],
      images: [
        {
          url: "https://adhi.is-a.dev/assets/preview.png",
          width: 1200,
          height: 630,
          alt: postData.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${postData.title} | Adarsh B A`,
      description: postData.excerpt,
      site: "@itzz__adhi",
      creator: "@itzz__adhi",
      images: ["https://adhi.is-a.dev/assets/preview.png"],
    },
  };
}

export default async function BlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  let postData;
  try {
    postData = await getPostData(resolvedParams.slug);
    if (!postData) notFound();
  } catch {
    notFound();
  }

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: postData.title,
    description: postData.excerpt,
    datePublished: postData.date,
    dateModified: postData.date,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://blog.adhi.is-a.dev/${postData.slug}`,
    },
    author: {
      "@type": "Person",
      name: "Adarsh B A",
      url: "https://adhi.is-a.dev",
    },
    publisher: {
      "@type": "Person",
      name: "Adarsh B A",
      url: "https://adhi.is-a.dev",
    },
    image: "https://adhi.is-a.dev/assets/preview.png",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <PostViewerClient
        initialTitle={postData.title}
        initialDate={postData.date}
        initialExcerpt={postData.excerpt}
        initialRawContent={postData.rawContent}
        initialTags={postData.tags}
        initialContentHtml={postData.contentHtml}
        slug={postData.slug}
      />
    </>
  );
}
