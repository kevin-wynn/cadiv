# Cadiv marketing preview

The five pages, local fonts, cyclists and film are in `site/`. The preview needs no Cadiv login or Strava account. It uses a separate static web server and has no access to your Cadiv app, its data or its Docker volumes.

## Unraid

Unzip the folder in its own directory. From the directory containing `compose.yaml`, run `docker compose up -d`. It listens on the Docker host's loopback address on port 4327 by default. For access from another machine on your LAN, put `CADIV_PREVIEW_BIND=` followed by your Unraid server's LAN IP in a new `.env` file beside `compose.yaml` before starting it. Browse to that IP on port 4327. You can set `CADIV_PREVIEW_PORT` in the same file if that port is taken.

If you prefer the Unraid Docker UI, create a separate `nginx:alpine` container. Map the extracted `site/` directory read-only to `/usr/share/nginx/html` and host port 4327 to container TCP port 80. Use a dedicated hostname or port so the site is served from the URL root.

For Compose, stop this preview from the same directory with `docker compose down`.

The two files inside `site/` named `docker-compose.yml` and `cadiv.env.example` are sample downloads for the training app's installation guide. Leave those as-is. Keep personal credentials outside the web root.
