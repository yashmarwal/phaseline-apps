import Link from "next/link";

export const metadata = { title: "Page not found" };

/** One themed 404 for the whole site (the root layout applies the gym's colours). */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">We could not find that page</h1>
      <p className="muted">The link may be old, or the member or page was removed.</p>
      <div className="flex flex-wrap gap-3">
        <Link prefetch={false} href="/gym/app" className="btn btn-primary">Go to the overview</Link>
        <Link prefetch={false} href="/" className="btn">All apps</Link>
      </div>
    </main>
  );
}
