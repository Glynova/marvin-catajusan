import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Shield, Lock, Eye, Server, Mail, ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import FooterSection from "@/components/FooterSection";

const PrivacyPolicy = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />

      <main className="flex-1 section-padding section-container max-w-4xl mx-auto space-y-10">
        {/* Back Link */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
        </div>

        {/* Header */}
        <div className="space-y-4 border-b border-border pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider">
            <Shield className="h-3.5 w-3.5" /> Data Protection &amp; Security
          </div>
          <h1 className="font-heading text-3xl md:text-5xl font-bold tracking-tight">
            Data Privacy <span className="gradient-text">Protection Policy</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Last updated: November 28, 2026 · Effective for Marvin Catajusan Growth Strategy &amp; Consultancy
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-8 text-foreground/90 leading-relaxed text-sm md:text-base">
          <section className="space-y-3">
            <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" /> 1. Commitment to Privacy
            </h2>
            <p>
              Marvin Catajusan ("we", "our", or "us") is dedicated to protecting your personal data and business intelligence information. This Data Privacy Protection Policy outlines how we collect, use, store, and safeguard information when you visit our growth strategy platform, request technical audits, or interact with our lead generation pipelines.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" /> 2. Information We Collect
            </h2>
            <p>
              We collect information that you knowingly provide when scheduling growth audits or submitting inquiries:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li><strong className="text-foreground">Identity &amp; Contact Data:</strong> Name, professional email address, company name, and website URL.</li>
              <li><strong className="text-foreground">Business Metrics:</strong> Monthly ad spend, current acquisition funnel conversion rates, and revenue targets provided via our interactive growth calculators.</li>
              <li><strong className="text-foreground">Calendar &amp; Meeting Data:</strong> Scheduled audit times, time zones, and meeting preferences.</li>
              <li><strong className="text-foreground">Technical Telemetry:</strong> IP address, browser type, device information, and interaction logs captured securely for platform performance and security.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
              <Server className="h-5 w-5 text-primary" /> 3. How We Use Your Data
            </h2>
            <p>
              Your data is processed strictly for legitimate business and consultation purposes:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li>Generating tailored AI-powered technical architecture notes and growth audit assessments.</li>
              <li>Scheduling meetings and synchronizing calendar appointments securely with Google Calendar.</li>
              <li>Sending transactional booking confirmations, host briefings, and follow-up communication.</li>
              <li>Enhancing website security, optimizing lead pipelines, and preventing fraudulent submissions.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-bold text-foreground">4. Data Security &amp; Storage</h2>
            <p>
              We enforce enterprise-grade security protocols, including TLS encryption in transit, encrypted database storage via secure cloud infrastructure, and strict role-based access controls. We never sell, rent, or trade your personal or business data to third-party data brokers.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-bold text-foreground">5. Your Privacy Rights (GDPR &amp; CCPA)</h2>
            <p>
              Depending on your jurisdiction, you have the right to:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li>Request access to the personal data we hold about you or your business.</li>
              <li>Request correction of inaccurate or incomplete data.</li>
              <li>Request deletion of your contact records and consultation history.</li>
              <li>Opt-out of marketing communications at any time.</li>
            </ul>
          </section>

          <section className="space-y-3 border-t border-border pt-6">
            <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" /> 6. Contact &amp; Privacy Inquiries
            </h2>
            <p>
              If you have any questions, concerns, or requests regarding this Data Privacy Protection Policy, please reach out directly:
            </p>
            <div className="card-glass p-5 rounded-xl space-y-2 inline-block">
              <p className="font-medium text-foreground">Marvin Catajusan · Growth &amp; Brand Strategy</p>
              <p className="text-muted-foreground text-xs">Email: <a href="mailto:pugoymarvin14@gmail.com" className="text-primary underline">pugoymarvin14@gmail.com</a></p>
            </div>
          </section>
        </div>
      </main>

      <FooterSection />
    </div>
  );
};

export default PrivacyPolicy;
