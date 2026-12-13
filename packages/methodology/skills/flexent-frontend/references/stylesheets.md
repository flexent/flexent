## Nightshade stylesheets

- Use `src/main/stylesheets/` for one app. For multiple apps use `frontend/stylesheets/src/main/` and export `./src/main/index.css` from that package.
- Import the entry once in [main.ts](spa.md). Keep the same layer order in the HTML shell if it declares layers.

### `src/main/stylesheets/index.css`

```css
@layer nightshade, nightshade-docs, nightshade-components, app;

@import 'nightshade/css';
@import './palette.css' layer(app);
@import './variables.css' layer(app);
@import './type.css' layer(app);
```

### `src/main/stylesheets/palette.json`

- Set the base and primary ramps for the app. Edit the JSON to change the colors.

```json
{
    "ramps": [
        {
            "name": "base",
            "hue": 260,
            "chroma": 0.2,
            "lightness": 1
        },
        {
            "name": "primary",
            "hue": 168,
            "chroma": 1.5,
            "lightness": 1
        }
    ]
}
```

### `src/main/stylesheets/palette.css`

- Generate this file from the workspace root. In a shared stylesheets package, use `src/main/palette.json` and `src/main/palette.css`.

```sh
npx nightshade palette -f src/main/stylesheets/palette.json -o src/main/stylesheets/palette.css
```

- This excerpt shows two generated tokens. Keep the full generated file alongside its input.

```css
:root {
    --color-base-50: light-dark(oklch(0.98 0.004 260), oklch(0.36 0.004 260));
    --color-primary-500: light-dark(oklch(0.64 0.18 168), oklch(0.72 0.18 168));
}
```

### `src/main/stylesheets/variables.css`

```css
:root {
    --font-main: Jost, system-ui, sans-serif;
    --font-alt: Comfortaa, sans-serif;
    --font-size-m: 18px;
    --font-size-xxl: 36px;
    --line-height: var(--sp3);
    --radius-m: var(--sp);
}
```

### `src/main/stylesheets/type.css`

```css
html {
    font-family: var(--font-main);
    font-size: var(--font-size-m);
    line-height: var(--line-height);
}

h1 {
    font-family: var(--font-alt);
    font-size: var(--font-size-xxl);
    line-height: 1;
}
```
