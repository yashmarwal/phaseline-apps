import Mark, { SpotterWordmark, type MarkKey } from "./Mark";

/** The logo lockup used in every header and footer: the mark, then the name (Spotter OS uses its traced lettering). */
export default function Brand({ name, mark }: { name: string; mark: MarkKey }) {
  return (
    <>
      <Mark letters={mark} className="lp-mark" />
      {mark === "SO" ? (
        <>
          <SpotterWordmark className="lp-wordmark" />
          <span className="lp-sr">{name}</span>
        </>
      ) : (
        <span className="lp-brand-name">{name}</span>
      )}
    </>
  );
}
