import { shade } from '../pages';

// One page: a sheet of paper (under the blocks) and its notes (over them), both pinned to the
// screen while the page's scroll goes by. `head` and `floor` are printed on the paper; `pins`
// and the children lie on top.
export default function Page({ as: Sheet = 'section', def, lay = 'left', label, head, floor, pins, children }) {
  return (
    <Sheet className="pg" id={def.id} data-lay={lay} aria-label={label} style={shade(def)}>
      {def.also?.map((id) => <span key={id} id={id} className="anchor" aria-hidden="true" />)}
      <div className="edge" aria-hidden="true" />
      <div className="paper">
        {head && <div className="head" data-head>{head}</div>}
        {floor}
      </div>
      <div className="note">
        <div className="foot" data-foot>{children}</div>
        {pins}
      </div>
    </Sheet>
  );
}

// A key to the picture: what the coloured blocks stand for.
export function Key({ of, children }) {
  return <span className="key"><i style={{ background: of }} aria-hidden="true" />{children}</span>;
}

export function Out({ href, children, className = 'out', ...rest }) {
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
}
