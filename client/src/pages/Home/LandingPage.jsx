import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cross,
  ShieldCheck,
  HeartHandshake,
  Lock,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import api from '../../services/api';
import ProfileCard from '../../components/ProfileCard';
import AppNavigation from '../../components/AppNavigation';
import GoogleContinueButton from '../../components/GoogleContinueButton';
import { useAuth } from '../../contexts/AuthContext';

const HOW_IT_WORKS = [
  { step: '1', title: 'Create Profile', desc: 'Register in 5 simple steps with your personal, family, and church details.' },
  { step: '2', title: 'Pastor Verification', desc: 'Our Church Administrator reviews your details so families can connect with trust.' },
  { step: '3', title: 'Find Matches', desc: 'Search Christian brides and grooms by denomination, location, and age.' },
  { step: '4', title: 'Connect With Families', desc: 'Send interest, get mutual acceptance, and begin respectful conversations.' },
];

const WHY_CHOOSE_US = [
  { icon: ShieldCheck, title: 'Pastor Verified', desc: 'Every profile is reviewed by an authorized Church Administrator before becoming active.' },
  { icon: HeartHandshake, title: 'Family Friendly', desc: 'Simple, dignified experience designed for brides, grooms, and parents alike.' },
  { icon: Lock, title: 'Privacy Protected', desc: 'Your phone number and private church records are never shown publicly.' },
];

const CHURCH_MAP_URL =
  'https://maps.google.com/maps?udm&fvr=1&pvq=CgwvZy8xcHlxZzZzOTIiFAoOY2l0eSBhZyBjaHVyY2gQAhgDiQEXBa86gXsCTA&lqi=ChVjaXR5IGFnIGNodXJjaCB0cmljaHlIosKN5_aVgIAIWi8QABABEAIYABgBGAIYAyIVY2l0eSBhZyBjaHVyY2ggdHJpY2h5KggIAhAAEAEQApIBGGFzc2VtYmxpZXNfb2ZfZ29kX2NodXJjaA&vet=10CAAQoqAOahcKEwjQuquLwbeYAxUAAAAAHQAAAAAQCA..i&cs=1&um=1&ie=UTF-8&fb=1&gl=in&sa=X&ftid=0x3baa8adce5b7142d:0x4c027b813aaf0517';

const FAQS = [
  {
    q: 'Who verifies profiles on Grace Christian Matrimony?',
    a: 'All submitted profiles are reviewed by an authorized Pastor / Church Administrator before becoming visible to members.',
  },
  {
    q: 'Are my phone number and baptism details public?',
    a: 'No. Contact details remain private until mutual interest is accepted and you allow sharing.',
  },
  {
    q: 'How much does membership cost?',
    a: 'Only ₹1,000 per year (365 days), which starts after both payment and Pastor profile approval.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [featured, setFeatured] = useState([]);
  const [openFaq, setOpenFaq] = useState(0);
  const [googleError, setGoogleError] = useState('');

  useEffect(() => {
    api
      .get('/search/featured')
      .then((res) => setFeatured(res.data?.data || []))
      .catch(() => setFeatured([]));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-lightBg dark:bg-darkBg text-textLightPrimary dark:text-white transition-colors duration-200 overflow-x-hidden">
      <AppNavigation />
      <div className="lg:pl-[250px] flex-1 min-w-0 flex flex-col">
        <main className="flex-1 flex flex-col">

          {/* HERO SECTION */}
          <section
            id="home"
            className="py-12 sm:py-20"
            style={{
              background: 'linear-gradient(135deg, var(--hero-1, var(--bg)), var(--hero-2, var(--primary-soft)))',
              color: 'var(--hero-text, var(--text))',
            }}
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-10 items-center">
              <div className="animate-fade-up">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-goldAccent text-[13px] font-semibold mb-5">
                  Pastor-Verified Christian Matrimony
                </span>
                <h1 className="font-heading text-[32px] sm:text-[42px] font-bold text-violetDeep dark:text-white leading-tight">
                  Find Your God-Given Life Partner
                </h1>
                <p className="mt-4 text-[16px] sm:text-[17px] text-textLightSecondary dark:text-textDarkSecondary max-w-lg leading-relaxed">
                  Where faith brings two hearts and families together.
                </p>
                <div className="mt-7 space-y-3">
                  {user ? (
                    <div className="flex flex-wrap gap-3.5">
                      <Link to="/search" className="btn-primary px-6 py-3.5">
                        Find Your Partner
                      </Link>
                      <Link
                        to={
                          user.role === 'PASTOR_ADMIN'
                            ? '/admin/dashboard'
                            : user.hasCompletedRegistration
                              ? '/dashboard'
                              : '/welcome'
                        }
                        className="btn-gold px-6 py-3.5"
                      >
                        {user.hasCompletedRegistration ? 'Go to Dashboard' : 'Register Now'}
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <GoogleContinueButton onError={setGoogleError} />
                      {googleError && (
                        <p className="text-[13px] text-rose-600 dark:text-rose-300 font-medium">
                          {googleError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="w-full max-w-md mx-auto lg:ml-auto rounded-3xl overflow-hidden border-4 border-white dark:border-darkCard shadow-lg animate-fade-in-scale">
                <img
                  src="/images/hero-couple.jpg"
                  alt="Christian wedding couple praying together in church"
                  fetchPriority="high"
                  decoding="async"
                  className="w-full aspect-[4/5] max-h-[480px] object-cover object-[50%_25%]"
                />
              </div>
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section className="py-14 border-y" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6">
              <h2 className="font-heading text-[24px] sm:text-[28px] font-bold text-center text-violetDeep dark:text-white mb-10">
                How It Works
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {HOW_IT_WORKS.map((item) => (
                  <div
                    key={item.step}
                    className="p-6 rounded-2xl bg-lightBg dark:bg-darkBg border border-lavenderSoft dark:border-white/10"
                  >
                    <span className="inline-flex w-9 h-9 rounded-full bg-violetPrimary text-white font-bold items-center justify-center text-sm">
                      {item.step}
                    </span>
                    <h3 className="font-heading text-lg font-semibold text-violetDeep dark:text-white mt-4">
                      {item.title}
                    </h3>
                    <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-2 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* WHY CHOOSE US */}
          <section id="about" className="py-14">
            <div className="max-w-6xl mx-auto px-4 sm:px-6">
              <h2 className="font-heading text-[24px] sm:text-[28px] font-bold text-center text-violetDeep dark:text-white mb-10">
                Why Choose Us
              </h2>
              <div className="grid md:grid-cols-3 gap-6">
                {WHY_CHOOSE_US.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="card-elegant p-6">
                      <div className="w-11 h-11 rounded-xl bg-lavenderSoft dark:bg-white/10 text-violetPrimary dark:text-goldAccent flex items-center justify-center mb-4">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-heading text-xl font-semibold text-violetDeep dark:text-white">
                        {item.title}
                      </h3>
                      <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-2 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* CHURCH LEADERSHIP / OWNER */}
          <section
            id="leadership"
            className="py-14 border-y"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6">
              <div className="grid md:grid-cols-[280px_1fr] gap-8 lg:gap-12 items-center">
                <div className="mx-auto w-full max-w-[280px]">
                  <div className="rounded-3xl overflow-hidden border-4 border-white dark:border-darkCard shadow-lg bg-lavenderSoft dark:bg-white/10">
                    <img
                      src="/images/pastor-jeyaprakash.jpg"
                      alt="Rev. Jeyaprakash, Senior Pastor of A.G Church Ponnagar,Trichy"
                      width="385"
                      height="449"
                      loading="lazy"
                      decoding="async"
                      className="w-full aspect-[4/5] object-cover object-top"
                    />
                  </div>
                </div>

                <div className="text-center md:text-left">
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-goldAccent text-[12px] font-bold uppercase tracking-wider">
                    <Cross className="w-3.5 h-3.5" />
                    Church Leadership
                  </span>
                  <h2 className="font-heading text-[26px] sm:text-[30px] font-bold text-violetDeep dark:text-white mt-3">
                    Rev. Jeyaprakash
                  </h2>
                  <p className="text-[16px] font-semibold text-[var(--primary)] mt-1">
                    Senior Pastor, A.G Church Ponnagar,Trichy
                  </p>
                  <p className="text-[13px] font-medium text-[var(--muted)] mt-1">
                    Owner of Grace Christian Matrimony
                  </p>
                  <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-4 leading-relaxed max-w-xl mx-auto md:mx-0">
                    Grace Christian Matrimony is owned and guided by Rev. Jeyaprakash of A.G Church
                    Ponnagar,Trichy. The church is located in Ponnagar and can be found on Google Maps below.
                  </p>
                  <div className="mt-5 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3">
                    <a
                      href={CHURCH_MAP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary inline-flex items-center justify-center gap-2 py-3 px-5 text-[14px] w-full sm:w-auto"
                    >
                      <MapPin className="w-4 h-4 shrink-0" />
                      View Church on Google Maps
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                    <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--muted)]">
                      <Cross className="w-3.5 h-3.5 text-[var(--primary)]" />
                      A.G Church Ponnagar,Trichy
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* FEATURED PROFILES */}
          <section className="py-14 border-y" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <h2 className="font-heading text-[24px] sm:text-[28px] font-bold text-violetDeep dark:text-white">
                  Featured Profiles
                </h2>
                <Link to="/search" className="btn-outline py-2 px-4 text-[14px]">
                  View All Matches
                </Link>
              </div>
              {featured.length > 0 ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featured.slice(0, 3).map((profile) => (
                    <ProfileCard key={profile.id} profile={profile} showActions={false} />
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-lightBg dark:bg-darkBg border border-lavenderSoft dark:border-white/10 text-center">
                  <p className="text-[16px] font-medium text-violetDeep dark:text-white">
                    Approved profiles appear here after Pastor verification.
                  </p>
                  <Link to="/register" className="btn-primary mt-4">
                    Create Profile
                  </Link>
                </div>
              )}
            </div>
          </section>

          {/* MEMBERSHIP PLAN */}
          <section id="membership" className="py-14">
            <div className="max-w-3xl mx-auto px-4 sm:px-6">
              <div className="card-elegant p-8 sm:p-10">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                      Christian Matrimony Annual Plan
                    </p>
                    <h2 className="font-heading text-[32px] font-bold mt-2 text-[var(--text)]">
                      &#8377;1,000 <span className="text-base font-normal text-[var(--muted)]">/ year</span>
                    </h2>
                    <ul className="mt-4 space-y-2 text-[15px] text-[var(--text)]">
                      {[
                        'Create matrimonial profile',
                        'Discover Christian matches',
                        'Send and receive interests',
                        'Access approved profile details',
                        'Connect with mutually interested members',
                      ].map((b) => (
                        <li key={b} className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="shrink-0">
                    <Link to="/register" className="btn-gold px-7 py-3.5">
                      Subscribe Now
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="py-14 border-t" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="max-w-3xl mx-auto px-4 sm:px-6">
              <h2 className="font-heading text-[24px] sm:text-[28px] font-bold text-center text-violetDeep dark:text-white mb-8">
                Frequently Asked Questions
              </h2>
              <div className="space-y-3">
                {FAQS.map((faq, idx) => (
                  <div key={faq.q} className="card-elegant overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-[16px] text-violetDeep dark:text-white"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {openFaq === idx && (
                      <div className="px-5 pb-4 text-[15px] text-textLightSecondary dark:text-textDarkSecondary leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>

        {/* FOOTER */}
        <footer className="bg-[var(--surface)] border-t border-[var(--border)] text-[var(--text)] py-10 mt-auto transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[14px]">
              <div className="flex items-center gap-2">
                <Cross className="w-4 h-4 text-[var(--primary)]" />
                <span className="font-heading font-semibold">Grace Christian Matrimony</span>
              </div>
              <div className="flex flex-wrap justify-center gap-6 text-[var(--muted)]">
                <Link to="/legal/privacy" className="hover:text-[var(--primary)]">Privacy Policy</Link>
                <Link to="/legal/terms" className="hover:text-[var(--primary)]">Terms</Link>
                <Link to="/legal/refund" className="hover:text-[var(--primary)]">Refund Policy</Link>
              </div>
              <p className="text-[var(--muted)] text-[13px]">
                &copy; {new Date().getFullYear()} Grace Christian Matrimony
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-[var(--border)] text-center text-[12px] leading-relaxed text-[var(--muted)]">
              Owned and guided by{' '}
              <a
                href={CHURCH_MAP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--primary)] hover:underline"
              >
                Rev. Jeyaprakash, Senior Pastor, A.G Church Ponnagar,Trichy
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
