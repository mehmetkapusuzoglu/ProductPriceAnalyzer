const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const sharedPackage = path.resolve(workspaceRoot, 'packages/shared');

function resolvePackageDir(name) {
  return path.dirname(
    require.resolve(`${name}/package.json`, { paths: [projectRoot, workspaceRoot] }),
  );
}

/**
 * Metro + pnpm monorepo: resolve through real package dirs (Windows symlinks).
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  projectRoot,
  watchFolders: [sharedPackage, path.resolve(workspaceRoot, 'node_modules')],
  resolver: {
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(workspaceRoot, 'node_modules'),
    ],
    disableHierarchicalLookup: true,
    unstable_enableSymlinks: true,
    extraNodeModules: {
      '@babel/runtime': resolvePackageDir('@babel/runtime'),
      react: resolvePackageDir('react'),
      'react-native': resolvePackageDir('react-native'),
      zustand: resolvePackageDir('zustand'),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(projectRoot), config);
