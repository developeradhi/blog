import { supabase } from "./supabase";
import { extractTagsAndCleanContent } from "./tags";

export type PostData = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  rawContent?: string;
  tags?: string[];
  contentHtml?: string;
};

// Next.js requires synchronous-looking static paths or simple async fetching during build
export async function getSortedPostsData(): Promise<PostData[]> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("slug, title, excerpt, created_at, published")
    .neq("published", false)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching posts from Supabase:", error);
    return [];
  }

  return (data || []).map((post) => ({
    slug: post.slug,
    title: post.title,
    date: post.created_at,
    excerpt: post.excerpt,
  }));
}

export async function getPostData(slug: string): Promise<PostData | null> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("slug, title, excerpt, content, created_at")
    .eq("slug", slug)
    .single();

  if (error || !data) {
    console.error(`Error fetching post ${slug} from Supabase:`, error);
    return null;
  }

  const { tags, cleanContent } = extractTagsAndCleanContent(data.content || "");

  const { remark } = await import("remark");
  const html = await import("remark-html");

  const processedContent = await remark()
    .use(html.default)
    .process(cleanContent);
  const contentHtml = processedContent.toString();

  return {
    slug: data.slug,
    title: data.title,
    date: data.created_at,
    excerpt: data.excerpt,
    rawContent: cleanContent,
    tags,
    contentHtml,
  };
}
