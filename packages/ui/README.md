# @kjarni/ui

Sameiginlegir UI-íhlutir Kjarna — shadcn/ui á **Base UI** (`@base-ui/react`), Tailwind v4.

## Notkun

```tsx
import { Button } from "@kjarni/ui/components/button"
import { cn } from "@kjarni/ui/lib/utils"
```

Í appinu sem notar pakkann:

1. `"@kjarni/ui": "file:../../packages/ui"` í `dependencies` — **ekki** `workspace:*`,
   því Vercel keyrir `npm install` inni í app-möppunni og npm skilur ekki `workspace:`.
   Bættu líka `install-links=true` í `.npmrc` appsins svo npm setji inn afrit
   (react/@base-ui/sonner leysast þá úr node_modules appsins — eitt eintak).
2. `"@kjarni/ui"` í `transpilePackages` í `next.config` (pakkinn er hrár TS/TSX).
3. Tailwind v4 skannar ekki `node_modules`/aðra pakka sjálfkrafa — bættu við
   `@source "<slóð>/packages/ui/src/**/*.{ts,tsx}";` í CSS-skrána sem hleður Tailwind.
4. Appið þarf að skilgreina shadcn-þemabreyturnar (`--primary`, `--border` …).

## Íhlutir

badge, button, dialog, dropdown-menu, input, popover, scroll-area, separator,
slider, sonner, textarea, toggle, toggle-group, tooltip.

## Staða

- **apps/slokkvitaeki (TurboPaint)** notar pakkann — íhlutirnir voru færðir hingað óbreyttir.
- **apps/web** er enn með eigin afrit á Radix (eldri shadcn „new-york“). Útlit og API
  eru ólík (t.d. Button `asChild` vs `render`, hæð h-9 vs h-8), svo flutningur þangað
  breytir útliti og er sérstakt skref.

Nýr íhlutur: bættu honum við `src/components/` hér frekar en að afrita hann inn í app.
