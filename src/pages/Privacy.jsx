import usePageMeta from '../components/ui/usePageMeta';
import { companyInfo } from '../data/companyInfo';
import { isConnected, paymentsEnabled } from '../lib/config';
import LegalLayout from './LegalLayout';
import DataRequestForm from '../components/DataRequestForm';

const g = companyInfo.grievanceOfficer;

const sections = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <p>
        FixWow (“we”, “us”) operates this website and the FixWow doorstep services and marketplace. For the purposes of the
        Digital Personal Data Protection Act, 2023 (“DPDP Act”) we are the <strong>Data Fiduciary</strong> for the personal data
        described here. Registered address: {companyInfo.address.fullAddress}.
      </p>
    ),
  },
  {
    id: 'collect',
    title: 'What we collect',
    body: (
      <>
        <table>
          <thead><tr><th>Data</th><th>When</th></tr></thead>
          <tbody>
            <tr><td>Name, mobile number</td><td>Booking a service, placing an order, joining a waitlist, requesting a callback, test drive or sell valuation</td></tr>
            <tr><td>Service address, pincode, landmark</td><td>Booking a service or placing an order</td></tr>
            <tr><td>Job details and notes, photos you send us</td><td>Booking, WhatsApp conversations</td></tr>
            <tr><td>Seller profile: name, business name, description, location, photo/logo</td><td>Creating a seller account</td></tr>
            <tr><td>Partner application: trade, experience, locality</td><td>Applying to join the partner network</td></tr>
            <tr><td>Device data: preferred city, language and theme, cart</td><td>Stored in your browser’s local storage only</td></tr>
          </tbody>
        </table>
        {isConnected ? (
          <p>We do not collect or store payment card details.{paymentsEnabled && ' If you choose to pay online, the payment is handled entirely by Razorpay; we only receive the payment status and reference.'} We do not knowingly collect data of children under 18; bookings must be made by an adult.</p>
        ) : (
          <p>We do not collect or store payment card details, and this version of the site does not take online payments. We do not knowingly collect data of children under 18; bookings must be made by an adult.</p>
        )}
      </>
    ),
  },
  {
    id: 'storage',
    title: 'Where your data is stored',
    body: isConnected ? (
      <p>
        Bookings, orders and form submissions are sent over HTTPS to our database hosted in India (Supabase on AWS, Mumbai
        region). Your preferred city, language, theme and cart are also kept in your browser’s local storage.
      </p>
    ) : (
      <p>
        This version of the site runs in preview mode: booking data, orders and forms you fill in stay in your browser’s local
        storage on this device and are <strong>not sent to FixWow servers</strong>. Clearing your browser data removes them. To
        actually book a job, call <a href={companyInfo.phoneHref}>{companyInfo.phone}</a> or WhatsApp us.
      </p>
    ),
  },
  {
    id: 'purpose',
    title: 'Why we use it',
    body: (
      <ul>
        <li>To schedule, dispatch, perform and invoice the service you booked, and to deliver orders.</li>
        <li>To contact you about that booking or order by call, SMS or WhatsApp.</li>
        <li>To honour our 30-day rework guarantee, warranties and refunds.</li>
        <li>To tell you when we launch in your city, if you joined a waitlist.</li>
        <li>To prevent fraud and meet legal, tax and accounting obligations.</li>
      </ul>
    ),
  },
  {
    id: 'consent',
    title: 'Consent and legitimate uses',
    body: (
      <p>
        We process your data on the basis of your consent, which you give when you submit a form, and for legitimate uses
        allowed under Section 7 of the DPDP Act (for example, completing a service you asked for). You can withdraw consent at
        any time by writing to <a href={`mailto:${companyInfo.privacyEmail}`}>{companyInfo.privacyEmail}</a>; this does not affect
        processing already done. We do not send marketing messages without separate opt-in.
        When you book, we record the exact consent text you agreed to, its version and the time you gave it.
      </p>
    ),
  },
  {
    id: 'share',
    title: 'Who we share it with',
    body: (
      <ul>
        <li><strong>The technician or partner workshop</strong> assigned to your job — only your name, phone, address and job details.</li>
        {isConnected ? (
          <li><strong>Data Processors</strong> who help us run the service (database hosting in India on Supabase/AWS Mumbai, SMS/WhatsApp messaging{paymentsEnabled ? ', Razorpay for optional online payments' : ''}), bound by contract to use it only on our instructions.</li>
        ) : (
          <li><strong>No online processors on this site.</strong> In this preview version, bookings, orders and forms you fill in are saved in your own browser’s local storage only and are not sent to FixWow servers or any third-party processor. If you call or WhatsApp us, we handle what you share directly.</li>
        )}
        <li><strong>Government authorities</strong> when required by law.</li>
      </ul>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    body: (
      <ul>
        <li>Booking and order records: 3 years after the job, for warranty claims and disputes; invoices for 8 years as required by tax law.</li>
        <li>Waitlist entries: until we launch in your city, or 12 months — whichever is earlier.</li>
        <li>Callback and lead requests: 6 months.</li>
        <li>Seller and partner profiles: while the account is active, then 12 months.</li>
      </ul>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights',
    body: (
      <>
        <p>Under the DPDP Act you have the right to:</p>
        <ul>
          <li>access a summary of the personal data we hold about you and how we use it;</li>
          <li>correct, complete or update it;</li>
          <li>have it erased once it is no longer needed for the purpose it was collected (subject to legal retention);</li>
          <li>nominate another person to exercise these rights in case of death or incapacity;</li>
          <li>grievance redressal, and to complain to the Data Protection Board of India if you are not satisfied with our response.</li>
        </ul>
        {isConnected ? (
          <p>Use the form below, or email <a href={`mailto:${companyInfo.privacyEmail}`}>{companyInfo.privacyEmail}</a> from your registered number’s WhatsApp or include it in your email so we can verify you.</p>
        ) : (
          <p>Email <a href={`mailto:${companyInfo.privacyEmail}`}>{companyInfo.privacyEmail}</a> and include your registered mobile number so we can verify you. Data you entered on this preview site lives only in your browser; clearing site data erases it.</p>
        )}
        {isConnected && <DataRequestForm />}
      </>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: <p>We use reasonable security safeguards, including encrypted connections (HTTPS){isConnected ? ' and access controls for staff' : ''}. If a personal data breach occurs, we will inform affected users and the Data Protection Board as required by law.</p>,
  },
  {
    id: 'grievance',
    title: 'Grievance Officer',
    body: (
      <>
        <p>
          <strong>{g.name}</strong><br />
          Email: <a href={`mailto:${g.email}`}>{g.email}</a><br />
          Address: {g.address}<br />
          {g.responseTime}.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>We will post any changes on this page and update the date at the top. Material changes will be communicated by SMS or WhatsApp to customers with an active booking.</p>,
  },
];

export default function Privacy() {
  usePageMeta('Privacy policy', 'How FixWow collects, uses, keeps and protects your personal data under India’s Digital Personal Data Protection Act, 2023.');
  return <LegalLayout title="Privacy policy" updated="29 November 2026" intro="Plain-language summary of what we collect, why, for how long, and your rights under India’s Digital Personal Data Protection Act, 2023." sections={sections} />;
}
