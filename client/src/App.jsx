export function App() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--text)]">
      <section className="max-w-md w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          QueueLens
        </p>
        <h1 className="text-2xl font-semibold">Workspace Ready</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Phase P0 API and client scaffolding is running. Authentication and job
          screens will be added in later phases.
        </p>
      </section>
    </main>
  );
}

export default App;
