# Pack — Hero dark Apple do Stitch

Este pacote replica as cores-base do HTML que você colou.

## Arquivos

- `lib/theme/landing-theme.ts`
- `app/landing-theme.css`
- `components/landing/HeroAppleMobile.tsx`
- `tailwind.extend.landing.txt`

<!-- trigger deploy: fix META_REDIRECT_URI -->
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

## Regra absoluta de identidade visual

Todas as telas de auth, recuperação de senha, onboarding e entrada do produto devem ser continuação direta da landing.

É proibido criar uma identidade visual paralela para:
- login
- signup
- auth modal
- recuperar senha
- resetar senha
- onboarding

Princípios obrigatórios:
- mesma paleta da landing
- mesma tipografia da landing
- mesma linguagem de CTA
- mesma linguagem de links
- mesma linguagem de card/surface
- mesma linguagem de campos
- mesma sensação de produto premium

A landing é a fonte única de verdade visual.
Nenhuma tela de entrada pode decidir estilo isoladamente.

Toda nova superfície de auth deve:
1. reutilizar tokens/componentes visuais da landing
2. evitar classes duplicadas com pequenas variações
3. manter coerência visual imediata com a homepage
4. ser avaliada pela pergunta:
   “essa tela parece parte do mesmo produto visto na landing?”
