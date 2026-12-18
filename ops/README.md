# HanLearn deployment on WSL + Cloudflare

Production currently serves one public origin through `learn.featai.tech`:

`Cloudflare Tunnel (WSL) → Nginx proxy (Docker :80) → Web / API`

The production web build uses `VITE_API_URL=/api/v1`, so public browsers call
the API through the same hostname instead of trying to reach `localhost`.

The checked-in files are templates. Keep the real production environment file,
Cloudflare credentials, and tunnel config outside git.

Ubuntu currently keeps `Ubuntu-24.04` for the tunnel service and
`docker-desktop` because Docker Desktop requires it. No other WSL distro or
`feat-ai` tunnel remains on this machine.

Windows Startup runs the user-level `HanLearn-WSL-Tunnel.vbs` keepalive so the
Ubuntu tunnel remains available after the last terminal is closed.

## Continuous deployment

`.github/workflows/ci-cd.yml` runs on every push and pull request:

1. **web**: type-check, Vitest and a production build.
2. **api**: `cargo test --locked`.
3. **deploy** (pushes to `main` only, after both pass): SSH to the server and run
   `ops/deploy.sh`, which fast-forwards the server checkout to the pushed commit,
   runs `docker compose ... up -d --build` and waits for `http://127.0.0.1/health`.
   It stops without changing anything if the server checkout has uncommitted edits
   or commits that are not on `origin/main`.

### One-time server setup

```bash
# On the server (WSL), as the user that runs Docker:
ssh-keygen -t ed25519 -N '' -f ~/.ssh/hanlearn_deploy -C github-deploy
cat ~/.ssh/hanlearn_deploy.pub >> ~/.ssh/authorized_keys
sudo apt install -y openssh-server && sudo service ssh start
ssh-keyscan -p 22 <ssh-host>          # output goes into SSH_KNOWN_HOSTS
```

The checkout at `DEPLOY_PATH` must be a clone of this repository on `main` whose
`origin` can be fetched without a password, with the production `.env` beside the
compose files.

### GitHub settings (Settings → Secrets and variables → Actions)

| Secret | Value |
| --- | --- |
| `SSH_HOST` | Server host name or IP (the Cloudflare Access SSH host name when using a tunnel) |
| `SSH_USER` | Account on the server that can run `docker` |
| `SSH_PORT` | Optional, default `22` |
| `SSH_PRIVATE_KEY` | Contents of `~/.ssh/hanlearn_deploy` |
| `SSH_KNOWN_HOSTS` | Output of `ssh-keyscan` for the host |
| `DEPLOY_PATH` | Absolute path of the checkout on the server |
| `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` | Cloudflare Access service token, only with the tunnel |

| Variable | Value |
| --- | --- |
| `SSH_CLOUDFLARE_ACCESS` | `true` to reach SSH through the Cloudflare Tunnel (`cloudflared access ssh`) |
| `DEPLOY_COMPOSE_ARGS` | Optional; default `-f docker-compose.yml -f docker-compose.production.yml -f compose.learn.yml --profile public` |

For SSH through the tunnel, add an ingress rule such as
`- hostname: ssh.example.com` / `service: ssh://localhost:22` to the tunnel config,
and protect that host name with a Cloudflare Access application that allows the
service token.

### Push on commit

`.githooks/post-commit` pushes each commit on `main` to `origin`, which starts the
pipeline above. Enable it once per clone with `git config core.hooksPath .githooks`;
skip it for one commit with `NO_AUTO_PUSH=1 git commit ...`.
