# Deploy

Production runs on a Hetzner server («Production (Hetzner)» below). Staging runs on the user's VPS
(185.123.188.101, SuperHosting), beside the Euro Alliance CRM until the CRM moves to the production
server. DNS for `staging` and `staging-cms` is an A record at SuperHosting (cPanel → Zone Editor);
MX is never touched.

| Address | What | Access |
|---|---|---|
| https://staging.euro-alliance.net | the site | basic auth |
| https://staging-cms.euro-alliance.net | the same app; `/` opens `/admin` | basic auth, then the Payload login |
| https://crm.euro-alliance.net | the CRM (separate repo) | IP allowlist in the CRM's nginx |

## On the VPS

```
/opt/edge                     Caddy on 80/443, Let's Encrypt (edge/)
  Caddyfile, docker-compose.yml
  .env                        STAGING_AUTH_USER, STAGING_AUTH_HASH (bcrypt, single-quoted)
/opt/euro-alliance-staging    Postgres 18 + the site (staging/)
  docker-compose.yml, deploy.sh
  .env                        POSTGRES_PASSWORD
  site.env                    the app's environment (staging/site.env.example)
/opt/euro-alliance-crm        the CRM; its nginx (crm-proxy) sits behind Caddy on the `edge` network
```

The stacks share the external Docker network `edge` (`docker network create edge`, once). Caddy
reaches `staging-site:3000` and `crm-proxy:80` by container name.

The site keeps two volumes: `media` (uploads) and `image-cache` (`/app/.next/cache/images`,
next/image's encoded AVIF and WebP files, at most 500 MB). Until v0.2.2 every deploy threw the
encoded files away, and the first visitor to each page waited while all its photos, scans and
stickers were encoded again on the VPS's one CPU, the photo at the top among them. The image
declares the volume, so Compose keeps it across `deploy.sh` even with an older copy of
`docker-compose.yml` on the VPS; the named one also survives `docker compose down`. Emptying it is
safe (`docker volume rm euro-alliance-staging_image-cache` with the site stopped): the next visits
encode the images again.

## How a deploy happens

On every push to `main`, CI's `docker` job builds the image with
`NEXT_PUBLIC_SITE_URL=https://staging.euro-alliance.net` and pushes `musev/eac:site-staging` (and
`site-staging-<sha>`) to Docker Hub. Once typecheck, lint, unit tests and the secret scan pass too,
`deploy-staging` SSHes into the VPS with a key that may only run `deploy.sh` (pull, restart,
prune). e2e and Lighthouse don't hold the deploy. The VPS never builds.

Repository secrets: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `VPS_HOST`, `VPS_USER`,
`STAGING_DEPLOY_KEY` (private key; its public half is in root's `authorized_keys` as
`command="/opt/euro-alliance-staging/deploy.sh",restrict ssh-ed25519 …`). The VPS's ED25519 host
key is pinned in the workflow (`HOST_KEY`); update it there if the server is rebuilt.

By hand, on the VPS: `/opt/euro-alliance-staging/deploy.sh`. To roll back, set
`SITE_TAG=site-staging-<sha>` in `/opt/euro-alliance-staging/.env` and run it again.

## Request limits (v0.97.9, v0.97.14)

Caddy refuses a request body above what its route needs (`(body_limits)` in `edge/Caddyfile`, imported by `(staging)`): the wizard's form (`POST /api/inquiry`) 206 MB, the rest of `/api/` 21 MB, anything else 10 MB. The app reads the wizard's form as it arrives and stops at the first file past 20 MB; server actions take 5 MB. The site container may use 1 GB (`mem_limit` in `staging/docker-compose.yml`). After pulling a change to either: reload Caddy (`docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile` in `/opt/edge`) and recreate the site (`docker compose up -d site` in `/opt/euro-alliance-staging`). Production imports `body_limits` in its own site block.

## Staging is never indexed

Three layers, all needed only outside production:

1. The app: `ALLOW_INDEXING=false` (`site.env`), so `robots.txt` is `Disallow: /` and every page
   has `<meta name="robots" content="noindex, nofollow">`.
2. Caddy: `X-Robots-Tag: noindex, nofollow` on every response, files and media included.
3. Caddy: basic auth on everything except `robots.txt`, which stays readable so crawlers see the
   disallow instead of a 401.

**Production:** set `ALLOW_INDEXING=true`, drop `INQUIRY_EMAIL_OVERRIDE`, and give the production
host its own Caddy block **without** the `staging` snippet (no basic auth, no `X-Robots-Tag`).
Build the production image with the production `NEXT_PUBLIC_SITE_URL`: the staging image carries
the staging address. Then check that `https://<production>/robots.txt` allows crawling and lists
the sitemap, and that pages have no `noindex` (`docs/pr-plan.md` § 27).

## Content against staging

The staging seed runs on the VPS from its own image (`musev/eac:seed-staging`, built on demand by
the «Seed image» workflow): backup, dry run, run and checks are in [`docs/seeding.md`](../docs/seeding.md).
The database also listens on the VPS's loopback (port 5433) for a look over an SSH tunnel:
`ssh -N -L 5433:127.0.0.1:5433 eac` (POSTGRES_PASSWORD is in `/opt/euro-alliance-staging/.env`).

## Production (Hetzner)

Production and the CRM run on one Hetzner Cloud server in the client's project (EuroAlliance):
CX23, x86, Ubuntu 24.04, Hetzner's own server backups on, a Cloud Firewall open on 22 to all and on
80 and 443 to Cloudflare only. Cloudflare sits in front (v0.103.0, «Cloudflare» below). Staging
stays on the SuperHosting VPS above. The domain stays registered at SuperHosting and the mail stays
on its plan for now; the DNS moves to Cloudflare (MX, `mail`, `webmail`, `autodiscover` and
`teacher` keep their values, unproxied).

| Address | What | Access |
|---|---|---|
| https://euro-alliance.net | the site | public, indexed |
| https://www.euro-alliance.net | 301 to the address above | |
| https://cms.euro-alliance.net | the same app; `/` opens `/admin`; `X-Robots-Tag: noindex` | the Payload login |
| https://crm.euro-alliance.net | the CRM, moved from the VPS | IP allowlist in the CRM's nginx |

```
/opt/edge                 Caddy on 80/443 (edge-production/): Caddyfile, docker-compose.yml
  certs/                  Cloudflare's Origin CA certificate: origin.pem, origin.key (chmod 600);
                          origin-pull-ca.pem, our CA for Authenticated Origin Pulls
/opt/euro-alliance        Postgres 18 + the site (production/)
  docker-compose.yml, deploy.sh, backup.sh
  .env                    POSTGRES_PASSWORD, SITE_TAG (written by deploy.sh)
  site.env                the app's environment (production/site.env.example)
  backup.env              backup.sh's settings (production/backup.env.example), chmod 600
/opt/euro-alliance-crm    the CRM, as on the VPS
```

The site container may use 1.5 GB of the server's 4 GB. The request limits are the same snippet as
staging's (`(body_limits)`, copied into `edge-production/Caddyfile`; `tests/unit/deploy-caddy.test.ts`
fails if the copies differ).

### Deploy

Production is deployed by hand, a released version at a time: GitHub → Actions → «Deploy
production» → the version tag (`v1.0.0`). The workflow builds that tag's image with
`NEXT_PUBLIC_SITE_URL=https://euro-alliance.net`, pushes `musev/eac:site-production-<version>`, and
after the user approves the `production` environment, SSHes in with a key that may only run
`deploy.sh` (a forced command: `command="/opt/euro-alliance/deploy.sh",restrict ssh-ed25519 …` in
root's `authorized_keys`). `deploy.sh` takes only a `site-production-v…` tag, writes it to `.env`,
pulls, starts, and waits for the site's health check. Production requires a direct 200 response
from `/robots.txt` with crawling enabled and the apex HTTPS sitemap. If it fails, check both
`ALLOW_INDEXING` and the image's build-time public URL before switching DNS.

Repository settings: the `production` environment (the user as required reviewer) with the secrets
`PROD_HOST`, `PROD_USER`, `PROD_DEPLOY_KEY` and the variable `PROD_HOST_KEY` (the server's
`ssh-ed25519 AAAA…`); `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` as for staging.

Rollback: run the workflow again with the previous version, or on the server set `SITE_TAG` in
`/opt/euro-alliance/.env` to the previous tag and run `/opt/euro-alliance/deploy.sh`.

### Before the cut-over

`cms.euro-alliance.net` is new, so its record can point at the server (proxied) before the site's,
and the whole site can be tried there (only `/` redirects to the admin; `noindex`). The inquiry form
works there too, since it checks the request's own host. The Origin CA certificate already covers
every name, so the cut-over waits for no certificate.

### Cloudflare

The zone `euro-alliance.net` is in the user's Cloudflare account (Free plan). In order:

1. **Add the zone** and let Cloudflare read the records, then compare them one by one with
   SuperHosting's zone (cPanel → Zone Editor): the MX (`spamexpert01/02.host.bg`), `mail`,
   `webmail`, `autodiscover`, `autoconfig`, `cpanel`, `teacher`, `staging`, `staging-cms`, the SPF
   and DKIM (`default._domainkey`) TXT records, and the rest. Every record that points at
   SuperHosting stays **DNS only** (grey); so do `staging` and `staging-cms` (their own Let's
   Encrypt on the VPS). Add DMARC (`_dmarc`, `v=DMARC1; p=none; rua=mailto:office@euro-alliance.net`).
2. **SSL/TLS:** mode «Full (strict)», «Always Use HTTPS» on, minimum TLS 1.2, no HSTS at Cloudflare
   (the app sends its own). Origin Server → Create certificate for `euro-alliance.net` and
   `*.euro-alliance.net` (15 years) → `/opt/edge/certs/origin.pem` and `origin.key` on the server.
3. **Authenticated Origin Pulls, per zone with our own certificate** (not Cloudflare's shared
   one, which every Cloudflare account presents). On the user's computer, never on the server:
   ```bash
   openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 \
     -subj /CN=euro-alliance-origin-pull-ca -keyout aop-ca.key -out origin-pull-ca.pem
   openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
     -subj /CN=euro-alliance-cloudflare -keyout aop-client.key -out aop-client.csr
   openssl x509 -req -in aop-client.csr -CA origin-pull-ca.pem -CAkey aop-ca.key \
     -CAcreateserial -days 3650 -out aop-client.pem
   ```
   Upload `aop-client.pem` and `aop-client.key` as the zone's origin-pull certificate (Cloudflare
   API, `POST /zones/{zone_id}/origin_tls_client_auth`; the dashboard only offers the shared one),
   turn Authenticated Origin Pulls on for the zone, and copy `origin-pull-ca.pem` to
   `/opt/edge/certs/`. Keep `aop-ca.key` in the password manager, then delete the local files. Caddy
   refuses every connection without that client certificate (`(origin_tls)`), so another Cloudflare
   account pointed at the server's IP gets nothing, Access included. Order: upload and turn it on
   at Cloudflare first, then reload Caddy with the CA.
4. **Cloudflare Access on `crm.euro-alliance.net`** (Zero Trust, free up to 50 users), in place of
   the CRM's IP allowlist: an application for `crm.euro-alliance.net` (the whole host, `/api/`
   included), one policy «Allow» with the e-mails of the CRM's users, login by a one-time PIN
   sent by e-mail (or Google), session 7 days. Nothing else calls the CRM (the site doesn't), so no
   service token is needed. The nginx allowlist (`deploy/nginx-proxy.conf` in the CRM's
   repository) stays until everyone has signed in through Access once, then it goes in the CRM's
   own change.
5. **Off**, or they break the site's Content-Security-Policy (nonces, no injected scripts): Rocket
   Loader, Email Address Obfuscation, Cloudflare Web Analytics' automatic setup (RUM), and any
   other feature that adds a script to the page. Caching stays the default (static files only):
   every page carries its own nonce, so HTML is never cached at the edge, and a content change
   needs no purge.
6. **Nameservers:** in SuperHosting's client area, the domain's nameservers → Cloudflare's two.
   Mail keeps working throughout, since every mail record keeps its value. From then on cPanel's
   Zone Editor no longer counts: a new DKIM key or mail record made in cPanel has to be copied to
   Cloudflare by hand.
7. **The cut-over:** `euro-alliance.net` and `www` → the Hetzner server's IPv4 (and AAAA for its
   IPv6), **proxied**; `cms` and `crm` the same. Rollback: the old A record (195.191.148.85) back,
   DNS only.

Request bodies: Cloudflare (Free and Pro) refuses one above 100 MB, so the wizard takes at most
95 MB of files per inquiry (`uploadLimits.maxTotalBytes`; Caddy's limit for `/api/inquiry` is
97 MB on both servers). The visitor's address: Caddy trusts `CF-Connecting-IP` only from
Cloudflare's ranges (the global options in `edge-production/Caddyfile`) and passes that address
alone as `X-Forwarded-For`, so the app keeps `TRUSTED_PROXY_HOPS=1` and the CRM's allowlist sees
the visitor. If Cloudflare adds ranges (https://www.cloudflare.com/ips/), update the Caddyfile and
the Hetzner firewall together.

### Backups

Two layers: Hetzner's daily image of the whole server (7 kept), and `backup.sh` nightly from root's
cron, which dumps the site's and the CRM's databases and sends them with the site's uploads to a
restic repository on the Storage Box (7 daily, 4 weekly, 6 monthly). The restic password is in
`/root/.restic-password`, with a copy kept outside the server. Restore, into a scratch database
first:

```bash
. /opt/euro-alliance/backup.env; export RESTIC_REPOSITORY RESTIC_PASSWORD_FILE
restic snapshots
restic restore latest --target /tmp/restore --include /var/backups/eac
docker exec prod-postgres createdb -U euro_alliance restore_test
docker exec -i prod-postgres pg_restore -U euro_alliance -d restore_test < /tmp/restore/var/backups/eac/site.dump
```

## Useful

```bash
docker compose -f /opt/euro-alliance-staging/docker-compose.yml logs -f --tail=200 site
docker compose -f /opt/edge/docker-compose.yml logs -f --tail=200 caddy
docker compose -f /opt/edge/docker-compose.yml exec caddy caddy reload --config /etc/caddy/Caddyfile
# backup
docker exec staging-postgres pg_dump -U euro_alliance -d euro_alliance -Fc > staging.dump
```
