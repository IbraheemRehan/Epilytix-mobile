/**
 * Postinstall script to patch @expo/ui broken jetpack-compose and swift-ui imports.
 * 
 * The @expo/ui package ships with stub files that do:
 *   export * from '../src/jetpack-compose';
 * 
 * This is a bare directory import expecting Metro to auto-resolve to index.ts,
 * but Metro's resolver doesn't resolve directories to index.ts in this context.
 * This script patches the files to explicitly reference the index file.
 */
const fs = require('fs');
const path = require('path');

const patches = [
  {
    file: 'node_modules/@expo/ui/jetpack-compose/index.js',
    content: "export * from '../src/jetpack-compose/index';\n",
  },
  {
    file: 'node_modules/@expo/ui/jetpack-compose/modifiers.js',
    content: "export * from '../src/jetpack-compose/modifiers/index';\n",
  },
  {
    file: 'node_modules/@expo/ui/swift-ui/index.js',
    content: "export * from '../src/swift-ui/index';\n",
  },
  {
    file: 'node_modules/@expo/ui/swift-ui/modifiers.js',
    content: "export * from '../src/swift-ui/modifiers/index';\n",
  },
];

patches.forEach(({ file, content }) => {
  const filePath = path.resolve(__dirname, file);
  if (fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Patched: ${file}`);
  }
});
