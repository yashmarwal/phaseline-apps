"use client";

/** Last resort when even the page frame fails. Plain on purpose: it cannot rely on the theme or the database. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: "30rem", margin: "0 auto" }}>
        <h1>We could not load this</h1>
        <p>Something went wrong on our side. Please try again in a moment.</p>
        <button onClick={() => reset()} style={{ padding: "0.75rem 1.25rem", fontSize: "1rem" }}>Try again</button>
      </body>
    </html>
  );
}
