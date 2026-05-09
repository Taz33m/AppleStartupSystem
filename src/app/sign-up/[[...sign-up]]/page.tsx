import Link from 'next/link';

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold text-ink">Accounts are not required</h1>
        <p className="mt-3 text-sm text-brand-gray-medium">
          Paste a public Google Drive link in the dashboard to generate a pitch deck.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex mt-6 px-4 py-2 rounded-lg bg-brand-heat text-white text-sm font-medium hover:bg-brand-heat-light"
        >
          Open dashboard
        </Link>
      </div>
    </div>
  );
}
