import { Link } from 'react-router-dom';
import './pages.css';
import SplitText from '../components/motion/SplitText';

export default function LegalLayout({ title, updated, intro, sections }) {
  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">{title}</li></ol>
          <SplitText as="h1" text={title} />
          <p className="legal-meta">Last updated {updated}</p>
          {intro && <p className="lede" style={{ marginTop: 16 }}>{intro}</p>}
        </div>
      </header>
      <div className="container legal-layout">
        <nav className="legal-toc" aria-label="On this page">
          <ol>
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
          </ol>
        </nav>
        <div className="prose">
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}>{s.title}</h2>
              {s.body}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
