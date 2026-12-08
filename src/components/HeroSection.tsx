import {useState} from 'react';
import {ArrowRight, Snowflake} from 'lucide-react';
import {HERO_IMAGE} from '../data/catalog';

export function HeroSection() {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="border-b border-slate-200 bg-gradient-to-b from-sky-50/60 to-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Campaign Proposition & Single Primary CTA */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-semibold text-[#0284C7]">
              শীত ২০২৬ · ৪৮% পর্যন্ত ছাড়
            </p>

            <h1 className="mt-3 font-display text-3xl font-bold leading-[1.18] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] [text-wrap:balance]">
              শীতের উষ্ণতায় নিখুঁত আভিজাত্য
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              অতিরিক্ত ভারী নয়, অথচ হাড়কাঁপানো শীতে দেয় নিশ্চিত সুরক্ষা। এক্সপোর্ট-মানের থার্মাল জ্যাকেট, শেরপা হুডি ও মেরিনো নিট — অর্ডার করলেই পৌঁছে যাবে আপনার ঠিকানায়।
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-5">
              <a
                href="#collection"
                className="inline-flex min-h-11 items-center gap-2.5 rounded-md bg-[#F97316] px-6 py-3 text-sm font-bold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <span>কালেকশন দেখুন</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>

              <a
                href="#order"
                className="inline-flex min-h-11 items-center px-2 py-2 text-sm font-semibold text-[#0284C7] underline decoration-sky-200 underline-offset-4 whitespace-nowrap shrink-0 hover:text-sky-700 transition-colors"
              >
                সরাসরি অর্ডার করুন
              </a>
            </div>

            <p className="mt-8 border-t border-slate-200 pt-5 text-xs sm:text-sm text-slate-500">
              অর্ডার কনফার্মে ডেলিভারি চার্জ ৳ ১৩০ অগ্রিম বিকাশ · পণ্যের মূল্য ক্যাশ অন ডেলিভারি
            </p>
          </div>

          {/* Right Column: Full-height Editorial Lookbook Image */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:min-h-[360px]">
              {!imgError ? (
                <img
                  src={HERO_IMAGE}
                  alt="Sikder Fassion উইন্টার কালেকশনের কুইল্টেড থার্মাল পাফার জ্যাকেট ও উল মাফলার"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover object-center lg:h-full"
                />
              ) : (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-slate-200 via-slate-100 to-sky-50 p-8 text-center">
                  <Snowflake className="h-10 w-10 text-[#0284C7]" aria-hidden="true" />
                  <p className="mt-3 font-display text-lg font-semibold text-slate-900">
                    Sikder Fassion — শীত ২০২৬ কালেকশন
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-width 4-Column Trust & Delivery Strip below hero split */}
        <div className="mt-12 grid grid-cols-2 divide-y divide-slate-200 border border-slate-200 bg-white sm:divide-y-0 sm:divide-x lg:grid-cols-4 rounded-xl overflow-hidden">
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">১০০% এক্সপোর্ট মান</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              যাচাইকৃত থার্মাল ফ্যাব্রিক ও নিখুঁত সেলাই
            </p>
          </div>
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">পণ্যের মূল্য COD</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              পণ্য হাতে পেয়ে যাচাই করে মূল দাম পরিশোধ
            </p>
          </div>
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">২৪–৭২ ঘণ্টায় ডেলিভারি</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              ঢাকায় ২৪ ঘণ্টায়, সারা দেশে ৭২ ঘণ্টায়
            </p>
          </div>
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">অগ্রিম বিকাশ ৳ ১৩০</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              অর্ডার কনফার্ম করতে ডেলিভারি চার্জ ৳ ১৩০ অগ্রিম বিকাশ প্রযোজ্য
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
