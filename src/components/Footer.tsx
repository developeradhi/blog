export default function Footer() {
  return (
    <footer className="w-full border-t border-neutral-900 bg-neutral-950 py-8 mt-auto">
      <div className="container mx-auto px-4 max-w-4xl flex flex-col md:flex-row items-center justify-between gap-4">
        <p className="text-sm text-neutral-500">
          © {new Date().getFullYear()} Adarsh B A. Built with Next.js.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-neutral-500">
          <a href="https://github.com/developeradhi" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-emerald-400 transition-colors">
            GitHub
          </a>
          <a href="https://linkedin.com/in/developeradhi" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-emerald-400 transition-colors">
            LinkedIn
          </a>
          <a href="https://x.com/itzz__adhi" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" className="hover:text-emerald-400 transition-colors">
            X
          </a>
          <a href="https://instagram.com/itzz__adhi" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:text-emerald-400 transition-colors">
            Instagram
          </a>
          <a href="https://www.hackerrank.com/profile/developeradhi" target="_blank" rel="noopener noreferrer" aria-label="HackerRank" className="hover:text-emerald-400 transition-colors">
            HackerRank
          </a>
          <a href="https://dev.to/developeradhi" target="_blank" rel="noopener noreferrer" aria-label="Dev.to" className="hover:text-emerald-400 transition-colors">
            Dev.to
          </a>
          <a href="https://www.reddit.com/user/am2206" target="_blank" rel="noopener noreferrer" aria-label="Reddit" className="hover:text-emerald-400 transition-colors">
            Reddit
          </a>
          <a href="https://g.dev/developeradhi" target="_blank" rel="noopener noreferrer" aria-label="Google Developers" className="hover:text-emerald-400 transition-colors">
            G.dev
          </a>
        </div>
      </div>
    </footer>
  );
}
