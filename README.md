# Pack — Hero dark Apple do Stitch

Este pacote replica as cores-base do HTML que você colou.

## Arquivos

- `lib/theme/landing-theme.ts`
- `app/landing-theme.css`
- `components/landing/HeroAppleMobile.tsx`
- `tailwind.extend.landing.txt`

## Onde colar

### 1) Tokens
Cole em:
`lib/theme/landing-theme.ts`

### 2) CSS global da landing
Cole em:
`app/landing-theme.css`

Depois importe no layout ou no `app/page.tsx` da landing:

```tsx
import "@/app/landing-theme.css";
```

### 3) Hero pronto
Cole em:
`components/landing/HeroAppleMobile.tsx`

### 4) Uso no page.tsx

```tsx
import HeroAppleMobile from "@/components/landing/HeroAppleMobile";

export default function Page() {
  return (
    <main className="landing-theme min-h-screen bg-[var(--oa-bg)] text-[var(--oa-text-primary)]">
      <HeroAppleMobile />
    </main>
  );
}
```

### 5) Opcional: levar as cores para o Tailwind
Use o conteúdo de `tailwind.extend.landing.txt` dentro do `theme.extend` do seu `tailwind.config.ts`.
