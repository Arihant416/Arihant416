// A section's opening: the mono label ("01 · Experience"), its heading and an optional line.
export default function SectionHead({ n, label, title, children }) {
  return (
    <header className="block-head">
      <p className="eyebrow">{`${n} · ${label}`}</p>
      <h2 className="block-title">{title}</h2>
      {children && <p className="block-dek">{children}</p>}
    </header>
  );
}
