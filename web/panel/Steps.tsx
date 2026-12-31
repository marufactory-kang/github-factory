export interface Step { name: string; note: string; state: 'done' | 'now' | 'later' | 'skip' }
/** A sequence down a line: filled squares are certain, brass is now, empty ones are still to come or passed over. */
export const Steps = ({ title, list }: { title: string; list: Step[] }) => (
  <div className="steps"><h3>{title}</h3><ol>{list.map((s) => <li key={s.name} className={s.state}><span aria-hidden="true" /><span>{s.name}</span><span>{s.note}</span></li>)}</ol></div>
);
