import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Store } from 'lucide-react';
import LeadModal from './LeadModal';

/** "Sell your old item" band + instant sell request form (stored as a lead for ops). */
export default function SellBanner({ title = 'Have an old bike, appliance or gadget to sell?', category = 'Home Appliances', categories = ['Cars & two-wheelers', 'Home Appliances', 'Mobiles & laptops', 'TVs & ACs'] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="sellband" aria-labelledby="sell-h">
      <div>
        <h2 id="sell-h">{title}</h2>
        <p>Doorstep valuation within 2 hours in live zones, free pickup, and payment by bank transfer once you accept the offer.</p>
      </div>
      <div className="cta-row">
        <button className="btn btn--primary" onClick={() => setOpen(true)}>Get a valuation <ArrowRight size={16} className="arrow" /></button>
        <Link to="/seller/dashboard" className="btn btn--ghost"><Store size={16} /> Seller hub</Link>
      </div>
      <LeadModal
        open={open}
        onClose={() => setOpen(false)}
        type="sell"
        eyebrow="Instant sell request"
        title="Sell your old item"
        intro="Tell us what it is. A valuation expert calls you back, inspects it at your door, and makes an offer — no obligation."
        fields={[
          { name: 'item', label: 'Item name & model', required: true, placeholder: 'e.g. Samsung 32" LED TV, Honda Activa 2019' },
          { name: 'category', label: 'Category', type: 'select', options: categories, default: categories.includes(category) ? category : categories[0], half: true },
          { name: 'expectedPrice', label: 'Expected price (₹)', type: 'number', min: 0, half: true, placeholder: '15000' },
          { name: 'name', label: 'Your name', required: true, half: true },
          { name: 'phone', label: 'Mobile number', type: 'tel', half: true },
          { name: 'pincode', label: 'Pincode', half: true, placeholder: '560064' },
        ]}
        submitLabel="Request free valuation"
        successTitle="Request received"
        successText="Our valuation expert will call you within 2 working hours to fix an inspection time."
      />
    </section>
  );
}
