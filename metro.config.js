const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Fix resolution specifically for react-native-safe-area-context v5.x
// without breaking other packages like @expo/ui that need standard resolution
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'react-native-safe-area-context') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/react-native-safe-area-context/lib/commonjs/index.js'),
      type: 'sourceFile',
    };
  }

  // Explicitly map @expo/ui broken jetpack-compose and swift-ui imports to their src files
  if (moduleName.startsWith('@expo/ui/jetpack-compose') || moduleName.startsWith('@expo/ui/swift-ui')) {
    let internalPath = moduleName.replace('@expo/ui/', '');
    // Append index.ts if it's pointing to a directory
    if (!internalPath.endsWith('.ts') && !internalPath.endsWith('.tsx')) {
      internalPath += '/index.ts';
    }
    
    const resolvedPath = path.resolve(__dirname, `node_modules/@expo/ui/src/${internalPath}`);
    return {
      filePath: resolvedPath,
      type: 'sourceFile',
    };
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
