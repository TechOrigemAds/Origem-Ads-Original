# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: .tmp-journey-e2e.spec.ts >> official journey with seeded session
- Location: .tmp-journey-e2e.spec.ts:8:5

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: /Criar link de rastreamento/i })
Expected: visible
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 30000ms
  - waiting for getByRole('heading', { name: /Criar link de rastreamento/i })

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - main [ref=e2]:
    - link "OA Origem Ads" [ref=e4] [cursor=pointer]:
      - /url: /
      - generic [ref=e5]: OA
      - generic [ref=e6]: Origem Ads
    - generic [ref=e8]:
      - generic [ref=e9]:
        - generic [ref=e10]: Entrar
        - button "Criar conta" [ref=e11]
      - heading "Entre" [level=1] [ref=e12]
      - paragraph [ref=e13]: Volte para sua conta.
      - button "Continuar com Google" [ref=e14]
      - generic [ref=e15]: ou
      - generic [ref=e18]:
        - generic [ref=e19]:
          - generic [ref=e20]: Email
          - textbox "seu@email.com" [ref=e21]
        - generic [ref=e22]:
          - generic [ref=e23]:
            - generic [ref=e24]: Senha
            - link "Esqueci minha senha" [ref=e25] [cursor=pointer]:
              - /url: /recuperar-senha
          - generic [ref=e26]:
            - textbox "Mínimo 8 caracteres" [ref=e27]
            - button "Mostrar" [ref=e28]
        - button "Continuar" [ref=e29]
      - generic [ref=e30]:
        - text: Ainda não tem conta?
        - button "Criar conta" [ref=e31]
  - button "Open Next.js Dev Tools" [ref=e37] [cursor=pointer]:
    - img [ref=e38]
  - alert [ref=e41]
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { createClient } from '@supabase/supabase-js';
  3  | 
  4  | const base = 'http://localhost:3000';
  5  | const projectRef = 'kyctmzaidgfcyxszgilp';
  6  | const storageKey = `sb-${projectRef}-auth-token`;
  7  | 
  8  | test('official journey with seeded session', async ({ page }) => {
  9  |   const supabase = createClient(
  10 |     'https://kyctmzaidgfcyxszgilp.supabase.co',
  11 |     'sb_publishable_pLh_sndQXAu-XW2GsVLU4A_qho2nXq8'
  12 |   );
  13 | 
  14 |   const { data, error } = await supabase.auth.signInWithPassword({
  15 |     email: 'admin@origemads.com.br',
  16 |     password: 'Vertebr@t4',
  17 |   });
  18 | 
  19 |   expect(error?.message || 'ok').toBe('ok');
  20 |   expect(data.session).toBeTruthy();
  21 | 
  22 |   await page.addInitScript(
  23 |     ({ key, session }) => {
  24 |       window.localStorage.setItem(key, JSON.stringify(session));
  25 |     },
  26 |     { key: storageKey, session: data.session }
  27 |   );
  28 | 
  29 |   const linkName = `QA Jornada ${Date.now()}`;
  30 | 
  31 |   await page.goto(`${base}/dashboard/tracking-links/new`, { waitUntil: 'domcontentloaded' });
> 32 |   await expect(page.getByRole('heading', { name: /Criar link de rastreamento/i })).toBeVisible({ timeout: 30000 });
     |                                                                                    ^ Error: expect(locator).toBeVisible() failed
  33 | 
  34 |   await page.getByPlaceholder('Ex.: Promo Maio').fill(linkName);
  35 |   await page.getByPlaceholder('11 99999-9999').fill('11 99999-9999');
  36 |   await page.getByRole('button', { name: /^Criar link$/i }).click();
  37 | 
  38 |   await expect(page.getByText(/Seu link/i)).toBeVisible({ timeout: 30000 });
  39 |   await page.getByRole('link', { name: /Ir para meus links/i }).click();
  40 |   await expect(page).toHaveURL(/\/dashboard\/tracking-links$/);
  41 | 
  42 |   await page.getByPlaceholder(/Promo Maio/i).fill(linkName);
  43 |   await page.getByRole('link', { name: /Abrir detalhes/i }).first().click();
  44 |   await expect(page).toHaveURL(/\/dashboard\/tracking-links\//);
  45 |   await expect(page.getByText(/O que fazer agora/i)).toBeVisible();
  46 | 
  47 |   await page.getByRole('link', { name: /Ver primeira leitura/i }).first().click();
  48 |   await expect(page).toHaveURL(/\/preview/);
  49 |   await expect(page.getByRole('heading', { name: /Seu primeiro sinal/i })).toBeVisible();
  50 | 
  51 |   await page.getByRole('link', { name: /Continuar para a visao completa/i }).click();
  52 |   await page.waitForLoadState('networkidle');
  53 |   const u = page.url();
  54 |   expect(u.includes('/paywall') || u.includes('/dashboard')).toBeTruthy();
  55 | });
  56 | 
```