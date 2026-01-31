import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-8">
      <div className="max-w-md text-center">
        <h2 className="text-4xl font-bold text-white mb-4">404</h2>
        <p className="text-white/60 mb-6">Page not found</p>
        <Link
          href="/"
          className="px-6 py-2 bg-amber-500 text-black font-medium rounded hover:bg-amber-400 transition-colors inline-block"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
