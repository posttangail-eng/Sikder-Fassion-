export function CraftAndProof() {
  const craftStandards = [
    {
      index: '০১.',
      title: 'উন্নত থার্মাল ও উল ফ্যাব্রিক',
      description:
        'প্রতিটি জ্যাকেট ও সোয়েটার বাছাইকৃত ৩২০–৪২০ জিএসএম ফ্যাব্রিকে তৈরি, যা ভারী না হয়েও শরীরের স্বাভাবিক উষ্ণতা ধরে রাখে।',
    },
    {
      index: '০২.',
      title: 'নিখুঁত সেলাই ও টেকসই হার্ডওয়্যার',
      description:
        'মরিচা-নিরোধক মেটাল জিপার, শক্তিশালী ডাবল-স্টিচ এবং ধোয়ার পর রঙ না ওঠার পরীক্ষিত নিশ্চয়তা।',
    },
    {
      index: '০৩.',
      title: 'ডেলিভারি ম্যানের সামনেই যাচাই',
      description:
        'পণ্য হাতে পেয়ে ফ্যাব্রিক ও সাইজ দেখে তারপর মূল্য পরিশোধের সুযোগ। সাইজ পরিবর্তনের প্রয়োজন হলে ৩ দিনের সহজ এক্সচেঞ্জ।',
    },
  ];

  const testimonials = [
    {
      quote:
        'ভোরবেলা মোটরসাইকেলে অফিস করতে হয়। নর্ডিক পাফার জ্যাকেটটা পরার পর কুয়াশা বা ঠান্ডা বাতাস একদমই ভেতরে ঢোকে না, অথচ ওজনে খুবই হালকা।',
      name: 'তানভীর আহমেদ',
      meta: 'ধানমন্ডি, ঢাকা · নর্ডিক থার্মাল পাফার জ্যাকেট',
    },
    {
      quote:
        'বাবার জন্য কাশ্মীরি ওয়েভ শাল আর নিজের জন্য মেরিনো কার্ডিগান অর্ডার করেছিলাম। পরদিনই হাতে পেয়েছি, বুনন আর ফিনিশিং দোকানের চেয়েও সুন্দর।',
      name: 'ফারহানা ইসলাম',
      meta: 'নাসিরাবাদ, চট্টগ্রাম · মেরিনো কার্ডিগান ও শাল',
    },
    {
      quote:
        'সিলেটের শীতে শেরপা ফ্লিস হুডিটা দারুণ কাজে দিয়েছে। ভেতরের লাইনিং খুবই নরম আর ধোয়ার পরও একটুও ববলিং উঠেনি।',
      name: 'রাশেদুল করিম',
      meta: 'জিন্দাবাজার, সিলেট · শেরপা ফ্লিস হুডি',
    },
  ];

  return (
    <section
      id="craft"
      className="border-t border-b border-slate-200 bg-slate-50 py-14 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Craftsmanship Standards */}
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#0284C7]">কেন Sikder Fassion বেছে নেবেন</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              শীতের পোশাকে নিখুঁত মান ও নির্ভরতা
            </h2>

            <div className="mt-8 divide-y divide-slate-200 border-t border-b border-slate-200">
              {craftStandards.map((item) => (
                <div key={item.index} className="py-5">
                  <h3 className="text-base font-semibold text-slate-900">
                    <span className="mr-2 font-mono text-sm text-emerald-900 tabular-nums">
                      {item.index}
                    </span>
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Attributable Customer Testimonials */}
          <div id="reviews" className="lg:col-span-6">
            <p className="text-xs font-medium text-slate-500">ক্রেতাদের অভিজ্ঞতা</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              যারা ইতোমধ্যে ব্যবহার করছেন
            </h2>

            <div className="mt-8 space-y-5">
              {testimonials.map((t) => (
                <figure
                  key={t.name}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <blockquote className="text-sm leading-relaxed text-slate-700">
                    “{t.quote}”
                  </blockquote>
                  <figcaption className="mt-3.5 border-t border-slate-100 pt-3">
                    <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.meta}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
