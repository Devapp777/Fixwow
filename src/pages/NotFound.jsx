import { Link } from 'react-router-dom';
import './pages.css';
import { ArrowRight } from 'lucide-react';
import usePageMeta from '../components/ui/usePageMeta';
import { useApp } from '../context/AppContext';
import SplitText from '../components/motion/SplitText';

export default function NotFound() {
  usePageMeta('Page not found', undefined, { noindex: true });
  const { openBooking } = useApp();
  return (
    <section className="section">
      <div className="container nf">
        <p className="num nf__code" aria-hidden="true">404</p>
        <div>
          <SplitText as="h1" className="display" text="This page needs a repair we can’t do." />
          <p className="lede" style={{ marginTop: 16 }}>The link may be old or mistyped. Here’s where most people were headed:</p>
          <ul className="nf__links" role="list">
            <li><Link className="link-u link-u--static" to="/services">Services & rate card</Link></li>
            <li><Link className="link-u link-u--static" to="/track">Track a booking</Link></li>
            <li><Link className="link-u link-u--static" to="/marketplace">Buy & sell refurbished</Link></li>
            <li><Link className="link-u link-u--static" to="/contact">Contact us</Link></li>
          </ul>
          <div className="cta-row" style={{ marginTop: 24 }}>
            <button className="btn btn--primary" onClick={() => openBooking()}>Book a service <ArrowRight size={16} className="arrow" /></button>
            <Link className="btn btn--ghost" to="/">Back to home</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
