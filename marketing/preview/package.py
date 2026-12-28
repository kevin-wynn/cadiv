"""Package the static marketing build for a separate local or Unraid preview."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

here = Path(__file__).resolve().parent
root = here.parent
build = root / "dist"
name = "cadiv-marketing-preview"
required = ("index.html", "cadiv-ascent.mp4", "self-host/index.html")
if not all((build / path).is_file() for path in required):
    raise SystemExit("Run npm run build first.")

with ZipFile(root / (name + ".zip"), "w", compression=ZIP_DEFLATED) as archive:
    for filename in ("compose.yaml", "README.md"):
        archive.write(here / filename, name + "/" + filename)
    for dependency in ("three", "@fontsource-variable/manrope", "@fontsource/chakra-petch"):
        license_file = root / "node_modules" / dependency / "LICENSE"
        archive.write(license_file, name + "/licenses/" + dependency.split("/")[-1] + ".txt")
    for path in sorted(build.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(build)
        if relative.parts[0] in {"_worker.js", "_routes.json"}:
            continue
        # Keep the generated social image alongside the responsive WebP files.
        if relative.parts[0] == "_astro" and (path.suffix == ".png" or (path.suffix == ".jpg" and path.name.startswith("ride-pack-"))):
            continue
        archive.write(path, name + "/site/" + relative.as_posix())
