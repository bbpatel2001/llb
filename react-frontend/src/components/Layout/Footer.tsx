import { Link } from 'react-router-dom';
import { useLocale } from '@/context/LocaleContext';
import { BrandMark } from './BrandMark';

export function Footer() {
  const { t } = useLocale();

  return (
    <footer className="bg-gray-900 text-gray-300 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid md:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="mb-4"><BrandMark light /></div>
            <p className="text-sm text-gray-400">{t('masterLawStudies')}</p>
            <p className="mt-4 max-w-xs text-xs leading-5 text-gray-500">Managed by Xeevi Computer Systems (OPC) P. L.</p>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-4">{t('quickLinks')}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/" className="hover:text-primary-400 transition">{t('home')}</Link></li>
              <li><Link to="/papers" className="hover:text-primary-400 transition">{t('papers')}</Link></li>
              <li><Link to="/study" className="hover:text-primary-400 transition">{t('study')}</Link></li>
              <li><Link to="/exam-schedule" className="hover:text-primary-400 transition">Exam Schedule</Link></li>
              <li><Link to="/flashcards" className="hover:text-primary-400 transition">{t('flashcards')}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-4">{t('resources')}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/about" className="hover:text-primary-400 transition">{t('about')}</Link></li>
              <li><Link to="/bar-enrollment" className="hover:text-primary-400 transition">AIBE & Bar Enrollment</Link></li>
              <li>
                <a
                  href="https://wa.me/916359730251"
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:text-emerald-300 transition"
                >
                  WhatsApp: +91 6359730251
                </a>
              </li>
              <li><Link to="/contact" className="hover:text-primary-400 transition">{t('contact')}</Link></li>
              <li><a href="#" className="hover:text-primary-400 transition">{t('privacy')}</a></li>
              <li><a href="#" className="hover:text-primary-400 transition">{t('terms')}</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-4">{t('follow')}</h4>
            <div className="flex gap-4 text-sm">
              <a href="#" className="hover:text-primary-400 transition">Twitter</a>
              <a href="#" className="hover:text-primary-400 transition">LinkedIn</a>
              <a href="#" className="hover:text-primary-400 transition">GitHub</a>
            </div>
          </div>
        </div>
        <div className="border-t border-gray-800 pt-8">
          <p className="text-center text-sm text-gray-400">
            © 2026 LLB Platform · Xeevi Computer Systems (OPC) P. L. · {t('allRightsReserved')}
          </p>
        </div>
      </div>
    </footer>
  );
}
