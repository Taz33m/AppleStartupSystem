import Link from 'next/link';

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold text-ink">Sign-in is disabled</h1>
        <p className="mt-3 text-sm text-brand-gray-medium">
          The MVP works with public Google Drive links and does not require an account.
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
