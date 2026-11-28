import { Link } from 'react-router-dom';
import usePageMeta from '../components/ui/usePageMeta';
import { companyInfo } from '../data/companyInfo';
import LegalLayout from './LegalLayout';

const p = companyInfo.policy;

const sections = [
  {
    id: 'scope',
    title: 'About these terms',
    body: <p>These terms apply when you book a service, place a marketplace order, or list items as a seller on FixWow. By confirming a booking or order you agree to them. Questions? Call {companyInfo.phone} or email {companyInfo.email}.</p>,
  },
  {
    id: 'pricing',
    title: 'Pricing',
    body: (
      <ul>
        <li>Labour prices are as listed on our <Link to="/services">rate card</Link> at the time of booking and include GST. There is no visit charge for booked services.</li>
        <li>Spare parts and consumables are extra. The technician quotes them before fitting; nothing is fitted without your approval.</li>
        <li>Unit-priced work (per sq.ft, per point, per day) is measured on site. You receive a written quote before work begins and can decline it at no charge.</li>
        <li>If the job turns out to be different from what was booked, the technician will explain the change and the new rate-card price before starting.</li>
      </ul>
    ),
  },
  {
    id: 'payment',
    title: 'Payment',
    body: <p>You pay after the work is done and tested, by UPI, card or cash. You receive a digital invoice on WhatsApp or SMS. Marketplace orders are paid on delivery after you inspect the item.</p>,
  },
  {
    id: 'cancel',
    title: 'Cancellation & rescheduling',
    body: (
      <ul>
        <li>Free cancellation or rescheduling up to {p.freeCancelHours} hours before your slot — from the <Link to="/track">tracking page</Link>, by phone or on WhatsApp.</li>
        <li>Cancelling after the technician has left for your address may carry a fee of up to ₹{p.lateCancelFee} to cover travel.</li>
      </ul>
    ),
  },
  {
    id: 'rework',
    title: '30-day rework guarantee',
    body: (
      <>
        <p>If the same fault on the same item returns within {p.reworkDays} days of the job being completed, we will fix it again at no labour charge. To claim, contact us with your booking ID.</p>
        <p>The guarantee does not cover: new or unrelated faults; damage from misuse, accidents, power surges or water; work done by others after our visit; or parts you supplied. Parts carry the manufacturer’s warranty.</p>
      </>
    ),
  },
  {
    id: 'refunds',
    title: 'Refunds',
    body: (
      <ul>
        <li>Services: if a job cannot be completed, you pay nothing for labour. If you’re unhappy with completed work and rework does not resolve it, we will refund the labour charge.</li>
        <li>Refurbished items: 7-day return if the item is not as described or develops a fault not caused by misuse. Refunds go back by UPI or bank transfer within 7 working days of pickup.</li>
        <li>Warranty periods for refurbished items are shown on each listing (typically 3–6 months).</li>
      </ul>
    ),
  },
  {
    id: 'garage',
    title: 'Mega Garage pickups',
    body: <p>For items taken to our workshop, we record the condition with photos at pickup, share an estimate before work, and return the item to your address. We are responsible for the item while it is in our custody.</p>,
  },
  {
    id: 'marketplace',
    title: 'Marketplace & sellers',
    body: (
      <ul>
        <li>Listings marked “Sample listing” on this prototype are illustrative and not for sale.</li>
        <li>Sellers must own the items they list and describe them accurately. FixWow may inspect, edit or remove listings.</li>
        <li>For vehicles, FixWow assists with RC and insurance transfer; the sale is between buyer and seller unless stated as sold by FixWow.</li>
      </ul>
    ),
  },
  {
    id: 'conduct',
    title: 'Safety & conduct',
    body: <p>Our technicians are background-verified and carry ID. Please ensure safe access to the work area and that an adult is present during the visit. We may decline work that is unsafe or illegal.</p>,
  },
  {
    id: 'liability',
    title: 'Liability & disputes',
    body: <p>Our liability for any claim is limited to the amount you paid for the service or item concerned, except where the law does not allow such a limit. These terms are governed by the laws of India, and courts in Bengaluru have jurisdiction. Before going to court, please contact our Grievance Officer at {companyInfo.grievanceOfficer.email}.</p>,
  },
];

export default function Terms() {
  usePageMeta('Terms of service', 'FixWow terms: transparent rate-card pricing, pay after service, free cancellation, 30-day rework guarantee and refunds.');
  return <LegalLayout title="Terms of service" updated="26 November 2026" intro="The short version: you see the price before we start, you pay after we finish, and if the same fault comes back within 30 days we fix it again." sections={sections} />;
}
