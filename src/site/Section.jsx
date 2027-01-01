import { ALSO } from '../anchors';

export function Section({ id, className = '', children, ...rest }) {
  return (
    <section id={id} className={className} {...rest}>
      {ALSO[id]?.map((old) => <span key={old} id={old} className="anchor" aria-hidden="true" />)}
      {children}
    </section>
  );
}

export function Out({ href, children, className = 'out', ...rest }) {
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
}
