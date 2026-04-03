import fs from 'node:fs/promises';
import path from 'path';

import { FuseV1Options, FuseVersion } from '@electron/fuses';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { MakerAppImage } from 'electron-forge-maker-appimage';
import { MakerPacman } from 'electron-forge-maker-pacman';
// import { MakerFlatpak } from '@electron-forge/maker-flatpak';
// import { MakerSnap } from '@electron-forge/maker-snap';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { VitePlugin } from '@electron-forge/plugin-vite';

const config: ForgeConfig = {
  packagerConfig: {
    icon: './build/icon',
    appBundleId: 'com.duzda.DeezerEnhanced.DeezerEnhanced',
    asar: true,
    extraResource: ['./assets'],
    appCategoryType: 'public.app-category.music',
  },
  // Workaround for: https://github.com/electron/forge/issues/3738,
  // This approach allows us to rely on Vite's tree shaking, while
  // still being able to ship the node modules, compared to externalizing
  // dependencies.
  hooks: {
    async postPackage(_forgeConfig, packageResult) {
      if (packageResult.platform !== 'win32') return;

      const FILES_TO_COPY: readonly string[] = [
        'dynwinrt.win32-arm64-msvc.node',
        'dynwinrt.win32-x64-msvc.node',
      ];

      const sourceNodeModulesPath = path.resolve(
        __dirname,
        'node_modules',
        '@microsoft',
        'dynwinrt',
        'dist'
      );

      for (const outputPath of packageResult.outputPaths) {
        const destAsarUnpackedNodeModules = path.resolve(
          outputPath,
          'resources',
          'app.asar.unpacked',
          '.vite',
          'build'
        );
        await fs.mkdir(destAsarUnpackedNodeModules, { recursive: true });

        for (const file of FILES_TO_COPY) {
          const from = path.join(sourceNodeModulesPath, file);
          const to = path.join(destAsarUnpackedNodeModules, file);
          await fs.cp(from, to, { recursive: true, preserveTimestamps: true });
        }
      }
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerAppImage({
      options: {
        productName: 'Deezer Enhanced',
        icon: './build/icon.png',
        categories: ['Audio'],
        mimeType: ['x-scheme-handler/deezer'],
      },
    }),
    new MakerPacman({}),
    // new MakerFlatpak({
    //   options: {
    //     files:
    //     productName: "Deezer Enhanced",
    //     icon: "./build/icon.svg",
    //     categories: ["Audio"],
    //   }
    // }),
    // new MakerSnap({
    //   features: {
    //     audio: true,
    //     mpris: 'com.duzda.deezer-enhanced',
    //     webgl: true,
    //   }
    // }),
    new MakerDeb({
      options: {
        productName: 'Deezer Enhanced',
        icon: './build/icon.png',
        categories: ['Audio'],
        mimeType: ['x-scheme-handler/deezer'],
      },
    }),
    new MakerRpm({
      options: {
        productName: 'Deezer Enhanced',
        icon: './build/icon.png',
        categories: ['Audio'],
        mimeType: ['x-scheme-handler/deezer'],
      },
    }),
    new MakerSquirrel({
      name: 'DeezerEnhanced',
      description:
        'An unofficial application for Deezer with enhanced features.',
      setupIcon: 'build/icon.ico',
      iconUrl:
        'https://github.com/duzda/deezer-enhanced/blob/master/build/icon.png',
    }),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main.ts',
          config: 'vite.config.ts',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.config.ts',
        },
        {
          entry: 'src/preload_view.ts',
          config: 'vite.config.ts',
        },
        {
          entry: 'src/view.ts',
          config: 'vite.config.ts',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
