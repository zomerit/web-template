# web-template

Generic React 19 + TypeScript + Vite frontend boilerplate.

## Stack

- **React 19** + TypeScript + **Vite 8**
- **Tailwind CSS v4** — configured in CSS, no config file
- **Radix UI** primitives for all interactive components
- **React Router v7**
- **Zustand** state management
- **PWA** support via `vite-plugin-pwa`
- **OIDC authentication** — a test-user sign-in page in dev via `VITE_DEV_BYPASS_AUTH`
- **React Compiler** — no `useMemo`/`useCallback`/`React.memo`

## Bootstrap a new project

Clone this repo once and keep it as a local template source:

```bash
git clone https://github.com/zomerit/web-template.git ~/templates/web-template
```

Then bootstrap your project's `web/` folder:

```bash
~/templates/web-template/bootstrap.sh ~/my-project/web
cd ~/my-project
git init && git add . && git commit -m "initial commit"
```

`bootstrap.sh` copies all template files into `web/`, writes `web/.base-version`,
and places `upgrade.sh` at the workspace root.

## Upgrade an existing project

Pull the latest template, then run the upgrade script from your workspace root:

```bash
cd ~/templates/web-template && git pull
cd ~/my-project
./upgrade.sh web/ ~/templates/web-template v1.1
```

Resolve any `CONFLICT:` lines printed, then commit. `src/_internal/` is always
replaced wholesale; your feature code is 3-way merged.

## Project-specific customization

After bootstrapping, update these files for your project:

| File | What to change |
|---|---|
| `package.json` | `name` and `description` fields |
| `index.html` | `<title>` |
| `.env.development.local` | `VITE_DEV_EMAIL` |
| `src/app/App.tsx` | routes |
| `src/app/nav-items.ts` | sidebar navigation |
| `src/app/i18n.ts` | translations |
| `src/components/layout/Layout.tsx` | app shell (avatar, nav wiring) |
| `src/features/` | add your features |

## Feature conventions

- One folder per feature: `src/features/<name>/` with `pages/`, `store.ts`, `types.ts`, `index.ts`
- State: Zustand store per feature, `use<Name>Store` hook
- Styles: `const s = { ... }` object at top of each file — no inline class strings in JSX
- Types: `type` (not `interface`) for all feature code
- Icons: always via `<Icon icon={...} />` from `@internal/ui` — never direct JSX
- Imports: `@/` for `src/`, `@internal/` for `src/_internal/` — no deep relative paths

## Contributing

Bug reports and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for how
these templates are built and merged downstream, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
for how we treat each other, and [SECURITY.md](SECURITY.md) for reporting a vulnerability
privately.

## License

Source-available under the [Apache License 2.0 with a No-Repackaging Rider](LICENSE).

**You own what you build.** Scaffold anything from this template, including
commercial and closed-source products. You own your project, there is no
source-disclosure obligation, no limit on how you use or sell it, and no
attribution required in your app's UI. That grant is perpetual and irrevocable
for the version you received.

**The one restriction:** you may not redistribute this template itself —
renamed, rebranded, restructured or ported — as a template, boilerplate,
starter kit or project generator. See Section 3 of the Additional Terms in
[LICENSE](LICENSE).

Because of that restriction this is not OSI-approved open source, so please
don't describe it as "Apache-2.0" without qualification. No warranty.
