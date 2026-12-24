export default function Loading() {
  return (
    <main id="main" className="container" aria-busy="true">
      <div role="status" className="stack">
        <p className="visually-hidden">Loading</p>
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--block" />
        <div className="skeleton skeleton--block" />
      </div>
    </main>
  );
}