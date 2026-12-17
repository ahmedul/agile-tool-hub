import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "Privacy policy for AgileToolHub, including clear handling for Local mode and AI mode across generator tools.",
  canonical: "https://agiletoolhub.com/privacy",
});

export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <Breadcrumbs items={[{ label: "Privacy" }]} />

      <span className="text-xs font-medium text-blue-600 uppercase tracking-wide">Policy</span>
      <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mt-2 mb-4">Privacy Policy</h1>
      <p className="text-lg text-gray-600 mb-8 pb-8 border-b border-gray-200">
        This page explains what data AgileToolHub processes and how data handling differs between
        Local mode and AI mode.
      </p>

      <div className="prose prose-gray max-w-none">
        <p>
          Last updated December 17, 2026
        </p>

        <h2>1. Overview</h2>
        <p>
          AgileToolHub provides templates and tools for software delivery workflows. Some tools run
          fully in your browser, and some tools offer an optional AI mode.
        </p>

        <h2>2. Local mode (browser-only)</h2>
        <p>
          In Local mode, generation happens in your browser. Input content is not sent to our server
          for model inference.
        </p>
        <ul>
          <li>Input stays on your device during generation</li>
          <li>We may store local usage counters in your browser (for feature limits)</li>
          <li>No account is required for Local mode</li>
        </ul>

        <h2>Collaboration workshops</h2>
        <p>
          EventStorming and User Story Mapping send board contents and display names through
          Supabase for shared sessions. Board snapshots are saved on our server and scheduled
          for deletion after 30 days of inactivity. Your browser also keeps a local recovery copy;
          clear browser storage to remove it. Anyone with a workshop link can join and edit it.
          Planning Poker and retrospective sessions also use Supabase for live collaboration.
        </p>

        <h2>3. AI mode</h2>
        <p>
          AI mode has not launched, and its generation endpoint is disabled. When available, AI input would be sent to our server and then forwarded to the AI provider
          to generate output.
        </p>
        <ul>
          <li>Input may include ticket notes, feature descriptions, or transcript text you paste</li>
          <li>Output is returned to your browser after generation</li>
          <li>Do not paste secrets, credentials, private keys, or regulated data unless approved by your organization</li>
        </ul>

        <h2>4. Analytics</h2>
        <p>
          We use website analytics to understand aggregate traffic and feature usage trends. This helps
          us improve content and tools.
        </p>
        <p>
          We measure checkout clicks separately. If you choose to share purchase and refund activity,
          we add an encrypted reference to your Stripe checkout link. This lets us send Google Analytics
          the product, amount, currency, time, a hashed transaction ID and your analytics identifiers.
          We exclude your name, email and card details from these events. You can buy and download the
          pack without selecting this option.
        </p>
        <p>
          We keep a limited delivery record in Supabase to prevent duplicate events and match refunds.
          Refunds may arrive first, so we temporarily keep their amount, time and hashed identifiers even
          when we have no matching purchase. We schedule unmatched refunds for deletion after three days
          and other delivery records after 180 days.
        </p>
        <p>
          Agent API requests may also produce aggregate server logs containing the tool name, response
          status, and a coarse caller category. We do not log request text, story content, or generated
          output for this measurement.
        </p>

        <h2>5. Feedback and feature requests</h2>
        <p>
          Some tools may include a feedback panel. A quick vote records the selected category only. If
          you choose to send a detailed request, the written message is sent to our serverless endpoint
          and may be stored as a GitHub issue so we can review and prioritise it.
        </p>
        <ul>
          <li>Do not include secrets, credentials, private customer data, or regulated data in feedback</li>
          <li>Detailed feedback may include the tool name, page URL, feedback type, timestamp, and message</li>
          <li>Quick votes and detailed requests are used to improve the product</li>
        </ul>

        <h2>6. Cookies and local storage</h2>
        <p>
          AgileToolHub may use browser storage for product functionality, such as session continuity,
          local preferences, and usage counters.
        </p>

        <h2>7. Security and retention</h2>
        <p>
          We use reasonable safeguards for data in transit. However, no method of transmission or
          storage is completely secure.
        </p>

        <h2>8. Third-party services</h2>
        <p>
          We may use third-party services for analytics, hosting, and AI generation. Those services
          have their own terms and privacy practices.
        </p>

        <h2>9. Your choices</h2>
        <ul>
          <li>Use Local mode if you do not want text sent for AI inference</li>
          <li>Avoid pasting sensitive internal data into any online tool</li>
          <li>Use vote-only feedback if you do not want to send a written request</li>
          <li>Clear your browser storage if you want to remove local counters and preferences</li>
        </ul>

        <h2>10. Contact</h2>
        <p>
          Questions about this policy can be sent through future support channels. Until then, use
          the public project contact path on GitHub.
        </p>
      </div>

      <div className="mt-10 border-t border-gray-200 pt-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Related pages</h2>
        <ul className="space-y-2 text-sm">
          <li>
            <Link href="/about" className="text-blue-600 hover:underline">
              → About
            </Link>
          </li>
          <li>
            <Link href="/pricing" className="text-blue-600 hover:underline">
              → Pricing
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}
