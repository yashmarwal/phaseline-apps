"use client";

/** Shown when a page or an action fails on our side, most often because the database could not be reached. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">We could not load this</h1>
      <p className="muted">Something went wrong on our side, or the connection dropped. Nothing you typed earlier was lost from your records. If you were saving something, open the page again and check before you repeat it.</p>
      <div className="flex gap-3">
        <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
        <a href="/gym/app" className="btn">Go to the overview</a>
      </div>
    </main>
  );
}
