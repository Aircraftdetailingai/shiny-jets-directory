'use client';

export default function DirectorySearchForm({ id = 'directory-search' }: { id?: string }) {
  return (
    <form action="/" method="get" className="max-w-md flex gap-2" id={id}>
      <input
        type="text"
        name="q"
        placeholder="Airport code, name, or city (KTEB, Teterboro, Chino)"
        className="flex-1 px-4 py-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-white text-sm placeholder-white/30 outline-none focus:border-blue-500/50 transition-colors"
      />
      <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 transition-colors">
        Search
      </button>
    </form>
  );
}
