import Link from "next/link";

export default function Hero() {
  return (
    <section className="relative text-center py-36 max-w-6xl mx-auto px-6 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-16 -translate-x-1/2 w-[36rem] h-[36rem] bg-blue-500/15 blur-3xl rounded-full" />
      </div>

      <h1 className="text-6xl font-bold leading-tight motion-fade-up">
        Descubra quais anúncios
        <span className="text-blue-400"> realmente dão lucro</span>
      </h1>

      <p className="mt-6 text-gray-400 text-xl max-w-3xl mx-auto motion-fade-up motion-delay-1">
        Origem Ads analisa seus dados e mostra exatamente
        quais anúncios escalar e quais pausar.
      </p>

      <div className="flex justify-center gap-4 mt-10 motion-fade-up motion-delay-2">
        <Link
          href="/login"
          className="bg-blue-500 px-8 py-4 rounded-xl font-semibold hover:bg-blue-400 transition-colors"
        >
          Começar agora
        </Link>

        <a
          href="#como-funciona"
          className="border border-gray-600 px-8 py-4 rounded-xl hover:border-gray-400 transition-colors"
        >
          Ver como funciona
        </a>
      </div>
    </section>
  );
}
