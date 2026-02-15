/**
 * Patch react-native-svg to use compiled output instead of TypeScript source.
 * 
 * react-native-svg v15+ sets "react-native": "src/index.ts" in its package.json,
 * which makes Metro resolve from TypeScript source files that reference fabric
 * native components. These fail to bundle in Expo Go.
 * 
 * This script removes the "react-native" field so Metro uses the "main" field
 * which points to the compiled lib/commonjs output.
 */
const fs = require("fs");
const path = require("path");

const pkgPath = path.join(__dirname, "..", "node_modules", "react-native-svg", "package.json");

if (!fs.existsSync(pkgPath)) {
  console.log("react-native-svg not installed yet, skipping patch.");
  process.exit(0);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

if (pkg["react-native"]) {
  delete pkg["react-native"];
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  console.log("✓ Patched react-native-svg: removed react-native source field");
} else {
  console.log("✓ react-native-svg already patched");
}
