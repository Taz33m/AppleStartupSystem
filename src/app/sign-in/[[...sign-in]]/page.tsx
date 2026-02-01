import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-navy to-slate-900">
      <SignIn
        appearance={{
          elements: {
            rootBox: "mx-auto",
            card: "bg-white/10 backdrop-blur-lg border border-white/20",
            headerTitle: "text-white",
            headerSubtitle: "text-slate-300",
            socialButtonsBlockButton: "bg-white/10 border-white/20 text-white hover:bg-white/20",
            formFieldLabel: "text-slate-300",
            formFieldInput: "bg-white/10 border-white/20 text-white",
            footerActionLink: "text-brand-accent hover:text-blue-400",
          },
        }}
        afterSignInUrl="/dashboard"
        signUpUrl="/sign-up"
      />
    </div>
  );
}
