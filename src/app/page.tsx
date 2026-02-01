'use client';

import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ArrowRight, Zap, FileText, Mail, BarChart3, Search, PenTool } from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();

  const features = [
    {
      icon: <FileText className="w-6 h-6" />,
      title: "Auto-Fill Applications",
      description: "Automatically fill out incubator applications using your saved data and AI-generated answers."
    },
    {
      icon: <Mail className="w-6 h-6" />,
      title: "VC Outreach Engine",
      description: "Build target lists, draft personalized emails, and automate follow-ups that actually reach inboxes."
    },
    {
      icon: <BarChart3 className="w-6 h-6" />,
      title: "Pitch Deck Builder",
      description: "Generate investor-ready pitch decks from your Google Drive data with consistent branding."
    },
    {
      icon: <Zap className="w-6 h-6" />,
      title: "Financial Models",
      description: "Create 3-year projections and investor-ready financial models in Google Sheets."
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-divider">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="AppleStartup Logo"
              width={40}
              height={40}
              className="rounded-lg"
            />
            <span className="font-semibold text-ink text-lg">AppleStartup</span>
          </div>
          <button
            onClick={() => router.push('/dashboard')}
            className="btn-primary"
          >
            Get Started <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="py-24 lg:py-32">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <div className="mb-8">
            <Image
              src="/logo.png"
              alt="AppleStartup Mascot"
              width={120}
              height={120}
              className="mx-auto mb-6"
            />
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 bg-brand-accent-muted rounded-full text-brand-accent text-sm font-medium mb-8">
            <Zap className="w-4 h-4" />
            Built for Hack the Stackathon @ YC
          </div>

          <h1 className="text-5xl lg:text-6xl font-bold text-ink tracking-tight mb-6">
            Your AI Co-Founder for<br /><span className="text-brand-navy">Startup Operations</span>
          </h1>

          <p className="text-xl text-muted max-w-2xl mx-auto mb-12">
            Stop drowning in applications, cold emails, and spreadsheets.
            AppleStartup automates the tedious work so you can focus on building your product.
          </p>

          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => router.push('/dashboard')}
              className="btn-primary text-lg px-8 py-4"
            >
              Start Building <ArrowRight className="w-5 h-5" />
            </button>
            <button className="btn-secondary text-lg px-8 py-4">
              Watch Demo
            </button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-brand-gray-bg">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-ink mb-4">
              Automate Your Founder Workflows
            </h2>
            <p className="text-lg text-muted max-w-2xl mx-auto">
              Powered by Firecrawl, Reducto, and Resend. Built on your Google Drive.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-white border border-divider rounded-2xl p-8 hover:border-brand-accent/30 hover:shadow-lg transition-all"
              >
                <div className="w-12 h-12 bg-brand-accent-muted rounded-xl flex items-center justify-center text-brand-accent mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-ink mb-2">{feature.title}</h3>
                <p className="text-muted">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-ink mb-4">
            Ready to 10x Your Productivity?
          </h2>
          <p className="text-lg text-muted mb-8">
            Connect your Google account and start automating in seconds.
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="btn-primary text-lg px-8 py-4"
          >
            Connect Google Account <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-divider py-8">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-sm text-muted">
          <span>Built with Firecrawl + Reducto + Resend</span>
          <span>Hack the Stackathon 2026</span>
        </div>
      </footer>
    </div>
  );
}
