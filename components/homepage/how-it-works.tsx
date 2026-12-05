export function HowItWorks() {
  const steps = [
    {
      number: "01",
      title: "We set up your menu",
      description: "Upload a photo of your existing menu or send it on WhatsApp. We digitize it with AI — no typing needed.",
      icon: (
        <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      number: "02",
      title: "We print and program",
      description: "Your custom NFC stand and QR code are printed and programmed with your menu link. Tested before dispatch.",
      icon: (
        <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
        </svg>
      ),
    },
    {
      number: "03",
      title: "Guests tap, you edit anytime",
      description: "Guests tap the stand or scan the QR to view your menu. You log in to change prices, add offers, or update dishes — no reprinting.",
      icon: (
        <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
    },
  ];

  return (
    <section id="how-it-works" className="py-20 bg-platform-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-platform-text mb-4">
            How it works
          </h2>
          <p className="text-xl text-platform-text-muted max-w-2xl mx-auto">
            From order to first tap in three steps
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 lg:gap-12">
          {steps.map((step, index) => (
            <div
              key={index}
              className="relative bg-platform-surface border border-platform-border rounded-2xl p-8 hover:shadow-lg transition-shadow"
            >
              {/* Number badge */}
              <div className="absolute -top-4 -left-4 w-16 h-16 rounded-full bg-gradient-to-br from-vyapaar-blue to-vyapaar-blue-light flex items-center justify-center text-white font-bold text-xl shadow-lg">
                {step.number}
              </div>

              {/* Icon */}
              <div className="text-platform-brand mb-6 mt-4">
                {step.icon}
              </div>

              {/* Content */}
              <h3 className="text-xl font-bold text-platform-text mb-3">
                {step.title}
              </h3>
              <p className="text-platform-text-muted leading-relaxed">
                {step.description}
              </p>

              {/* Connector line (except last) */}
              {index < steps.length - 1 && (
                <div className="hidden md:block absolute top-1/2 -right-6 lg:-right-12 w-6 lg:w-12 h-0.5 bg-gradient-to-r from-platform-brand to-transparent" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
