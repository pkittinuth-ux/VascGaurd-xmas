# Pages

TanStack Start uses **file-based routing**. In this project the routes directory is
`src/pages` (set with `tanstackStart.router.routesDirectory` in `vite.config.ts`), so every
`.tsx` file in this folder defines a route. Do **not** add a `src/routes/` folder — it would
not be picked up. The only root layout is `src/pages/__root.tsx`.

## Robot screens

Each screen of the robot face is its own page. They share one session (sensor link, device
address, last result) from `SessionProvider` in `src/components/vascguard/session.tsx`, which
`__root.tsx` wraps around every page.

| File                   | URL                 | Screen                                         |
| ---------------------- | ------------------- | ---------------------------------------------- |
| `index.tsx`            | `/`                 | Robot face — tap to start                      |
| `intro.tsx`            | `/intro`            | Introduction and device address                |
| `connecting.tsx`       | `/connecting`       | Connects to the ESP32, then moves on by itself |
| `device-not-found.tsx` | `/device-not-found` | Connection failed — retry or demo mode         |
| `guide.tsx`            | `/guide`            | How to place the fingers (auto-starts)         |
| `measuring.tsx`        | `/measuring`        | 30-second measurement                          |
| `retry.tsx`            | `/retry`            | Pulse too weak — measure again                 |
| `result.tsx`           | `/result`           | Risk result                                    |

`/guide` and `/measuring` send you to `/intro` when no sensor is connected, and `/result`
sends you to `/` when there is no result (for example after a page refresh).

## Conventions

| File                     | URL                                                     |
| ------------------------ | ------------------------------------------------------- |
| `index.tsx`              | `/`                                                     |
| `about.tsx`              | `/about`                                                |
| `users/index.tsx`        | `/users`                                                |
| `users/$id.tsx`          | `/users/:id` (dynamic — bare `$`, no curly braces)      |
| `posts/{-$category}.tsx` | `/posts/:category?` (optional segment)                  |
| `files/$.tsx`            | `/files/*` (splat — read via `_splat` param, never `*`) |
| `_layout.tsx`            | layout route (renders children via `<Outlet />`)        |
| `__root.tsx`             | app shell — wraps every page; preserve `<Outlet />`     |

`src/routeTree.gen.ts` is auto-generated. Don't edit it by hand.
