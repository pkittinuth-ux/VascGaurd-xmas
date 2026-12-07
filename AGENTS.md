<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs ESLint, then Oxlint with the strict rule set in
`tools/oxlint/strict.ts`, which `oxlint.config.ts` loads. Run it after
changing code and fix each finding in the code: do not disable a rule, add an
ignore, or add a cast to make it pass. The set is stricter than a usual React
setup: no `as` casts, `any` or `console`; named imports, not `import * as`;
return types on exports; braces on every `if`; explicit conditions
(`value !== null`, not `value`). Some rules read types, so fix type errors
first. `oxlint.config.ts` turns off the rules the starter files and
`src/components/ui/` break as shipped: add nothing to those lists. Oxlint
skips the files Lovable Cloud and Lovable Auth generate under
`src/integrations/`. Both tools skip the Lovable Emails files
(`src/routes/lovable/email/`, `src/routes/email/unsubscribe.ts`,
`src/lib/email-templates/`), companion apps (`expo/`, `mobile/`, `desktop/`),
`.lovable/` and agent tooling folders. The script reports ESLint errors only;
formatting is a warning, which `bunx eslint .` shows and `bunx eslint --fix .`
applies. Oxlint runs only after ESLint passes. When Lovable reports a `lint`
build error, that is this script failing after your last edit. The rules
belong to this project, so change one only when the user asks for a different
standard. Only Oxlint loads `tools/oxlint/`, `@cloudflare/oxlint-config`,
`@oxlint/plugins` and `oxlint-tsgolint`, so keep them even when a tool reports
them unused.

## VascGuard robot face
- Hardware link is MQTT: two XIAO ESP32-C6 boards (`xiao-c6-left`, `xiao-c6-right`), one fingertip sensor each, publish JSON to the public HiveMQ broker (topic `tensai/max30102/+/telemetry`), read in the browser over secure WebSocket (`wss://broker.hivemq.com:8884/mqtt`) in `src/lib/use-sensor.ts`; accepted payload shapes are in `src/lib/telemetry.ts`. Why wss: the site is served over https, which blocks plain `ws://`. Demo mode simulates it.
- Board protocol (firmware in `../esp32c6-code/`): the board publishes a retained `<base>/status` (`online`/`recording`, last will `offline`) and only streams `<base>/telemetry` after the site sends `{"cmd":"start","seconds":N}` to `<base>/cmd` (sent when /measuring opens; `{"cmd":"stop"}` when it is left). Commands go to every board that is online. "Connected" on /connecting means both a left and a right board said online (side comes from the deviceId); boards whose name doesn't say left/right are ignored because the broker is public.
- Risk rules live in `src/lib/risk.ts` with tests in `src/test/risk.test.ts`, based on the papers in the project's "VascGaurd 1 - 15 refs" folder: BPM < 50 or left/right BPM more than 10 apart → retry (same heart, so a mismatch is a bad reading); the risk score comes only from the left/right fingertip temperature difference (< 0.7 °C low, 0.7–1.0 °C medium, > 1.0 °C high, ref [7]). Pulse-waveform criteria ([9] AUSP ratio 0.95–1.05, [6] rise time > 200 ms) need raw PPG and are not used yet.
