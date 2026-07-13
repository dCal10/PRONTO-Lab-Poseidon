import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import starlight from '@astrojs/starlight';

const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site: 'https://prontolab.github.io',
  base,
  adapter: node({ mode: 'standalone' }),
  integrations: [
    starlight({
      title: 'Poseidon',
      description:
        'Documentation for Poseidon, a compiler-augmented system for automated rewriting and optimization of numerical floating-point code.',
      favicon: '/favicon.svg',
      customCss: ['./src/styles/custom.css'],
      components: {
        Footer: './src/components/StarlightFooter.astro',
        Header: './src/components/StarlightHeader.astro',
        ThemeProvider: './src/components/LightThemeProvider.astro',
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/PRONTOLab/Poseidon',
        },
      ],
      sidebar: [
        {
          label: 'Poseidon',
          items: [
            { label: 'Home', link: '/' },
            { label: 'Poseidon Explorer', link: '/poseidon-explorer/' },
            { label: 'Documentation', link: '/docs/' },
            { label: 'Tutorial', link: '/tutorial/' },
            { label: 'Install', link: '/install/' },
            { label: 'Papers & Talks', link: '/papers-talks/' },
            { label: 'RAPTOR', link: '/raptor/' },
          ],
        },
      ],
    }),
  ],
});
