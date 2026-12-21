// A section's opening: its title and line, exactly as they read before the redesign. On wide
// screens it holds the left column while the section's cards scroll past.
export default function SectionHead({ title, children }) {
  return (
    <header className="block-head">
      <h2 className="block-title">{title}</h2>
      {children && <p className="block-dek">{children}</p>}
    </header>
  );
}
