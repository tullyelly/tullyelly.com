export function RecoverySearch() {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className="mt-6 flex flex-wrap items-center gap-3"
    >
      <label className="sr-only" htmlFor="recovery-query">
        Search the site
      </label>
      <input
        id="recovery-query"
        name="q"
        type="search"
        placeholder="Search the site"
        className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-foreground"
      />
      <button type="submit" className="btn px-4">
        Search
      </button>
    </form>
  );
}
