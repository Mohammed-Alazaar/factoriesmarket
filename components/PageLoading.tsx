/** Shown at once while the next page loads on the server, so a click never looks ignored. */
export default function PageLoading() {
  return (
    <section className="box page-loading" aria-busy="true" aria-live="polite">
      <div className="box-head"><span className="sk sk-title" /></div>
      <div className="box-body">
        <span className="sr-only">Loading… جارٍ التحميل…</span>
        <span className="sk" />
        <span className="sk" />
        <span className="sk sk-short" />
        <span className="sk" />
        <span className="sk sk-short" />
      </div>
    </section>
  );
}
