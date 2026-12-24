-- Performance indexes for searched, filtered, and sorted columns.
-- Run this once in Supabase Dashboard -> SQL Editor.

-- Public journal listing: WHERE published IS DISTINCT FROM false ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_blog_posts_published_created_at
  ON public.blog_posts (published, created_at DESC);

-- Nexus OS Manage Posts ordering
CREATE INDEX IF NOT EXISTS idx_blog_posts_created_at
  ON public.blog_posts (created_at DESC);

-- Article comments & maintenance notice lookup: WHERE post_slug = ? ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_blog_comments_post_slug_created_at
  ON public.blog_comments (post_slug, created_at DESC);

-- Portfolio page view analytics (skip silently if table not created yet)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'page_views'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_page_views_path_created_at
      ON public.page_views (path, created_at DESC);
  END IF;
END $$;
