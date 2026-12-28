# Cadiv marketing

This directory builds the public site at [cadiv.cc](https://cadiv.cc). See the [art direction](docs/art-direction.md) for the brief, interaction and photo credits.

Use Node 22.21 or 24 and npm. From this folder, install the locked dependencies once with `npm ci`. Start the review site with `npm run dev -- --host 127.0.0.1 --port 4327`. Open [the local homepage](http://127.0.0.1:4327/).

Run `npm run typecheck` and `npm run build` to check the marketing site. The output goes in `dist/`. Run `python3 preview/package.py` after building to create a [standalone preview](cadiv-marketing-preview.zip). [Unraid instructions](preview/README.md) are included inside the archive.

The running training app and its Docker image are separate. The Compose and environment templates in `public/` are sample downloads for the self-hosting guide. They have no role in starting the marketing site.
