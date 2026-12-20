// A study's counts in one quiet line, each piece kept whole when the line wraps: "61 sources · 12 searches · …".
export function Counts({ pieces }: { pieces: readonly string[] }) {
  return (
    <>
      {pieces.map((piece, i) => (
        <span key={piece}>{i > 0 && " · "}<span className="counts-piece">{piece}</span></span>
      ))}
    </>
  );
}
