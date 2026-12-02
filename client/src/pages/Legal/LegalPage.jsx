import { Link } from 'react-router-dom';
import { Cross } from 'lucide-react';
import ThemeToggle from '../../components/ThemeToggle';

export default function LegalPage({ type = 'privacy' }) {
  const titles = {
    privacy: 'Privacy Policy & DPDP Act Compliance',
    terms: 'Terms & Conditions',
    refund: 'Membership Refund Policy',
  };

  return (
    <div className="min-h-screen bg-lightBg dark:bg-darkBg py-12 px-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="max-w-3xl mx-auto card-elegant p-8 space-y-4">
        <Link to="/" className="inline-flex items-center gap-2 text-violetDeep dark:text-white font-heading font-bold">
          <Cross className="w-5 h-5 text-goldAccent" /> Grace Christian Matrimony
        </Link>
        <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">{titles[type]}</h1>
        <div className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary space-y-3 leading-relaxed">
          {type === 'privacy' && (
            <>
              <p>
                Grace Christian Matrimony collects personal, family, and voluntary Christian details strictly with your explicit consent in accordance with the Digital Personal Data Protection (DPDP) Act, India.
              </p>
              <p>
                Identity documents, church verification letters, baptism records, and pastor contact numbers are never exposed publicly and are accessible only to authorized Church Administrators.
              </p>
            </>
          )}
          {type === 'terms' && (
            <p>
              Registration is open to eligible Christian brides (minimum 18 years) and grooms (minimum 21 years) as per Indian law. Grace Christian Matrimony provides a Pastor-verified platform for introductions and does not guarantee marriage.
            </p>
          )}
          {type === 'refund' && (
            <p>
              The annual membership fee of ₹1,000 covers 365 days of platform access and Pastor verification services. Membership begins once both payment and Pastor approval are completed.
            </p>
          )}
        </div>
        <Link to="/" className="btn-outline inline-block">Back to Home</Link>
      </div>
    </div>
  );
}
