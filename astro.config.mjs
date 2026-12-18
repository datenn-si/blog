// @ts-check
import { spawn } from 'node:child_process';
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, fontProviders } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import expressiveCode from 'astro-expressive-code';
import { unified } from '@astrojs/markdown-remark';
import rehypeExternalLinks from 'rehype-external-links';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypeSlug from 'rehype-slug';
import rehypeToc from 'rehype-toc';
import remarkGfm from 'remark-gfm';
import remarkLinkCard from 'remark-link-card-plus';
import remarkGithubAlerts from 'remark-github-alerts';

import { isOnionBuild, siteConfig } from '@/constants';
import { ogImageIntegration } from '@/lib/og-image';

const pagefindBin = fileURLToPath(new URL('./runner/bin.cjs', import.meta.resolve('pagefind')));

/** @returns {import('astro').AstroIntegration} */
function onionCleanupIntegration() {
  return {
    name: 'onion-cleanup',
    hooks: {
      // Astro emits the comments script chunk even when the component is
      // omitted, so drop it once nothing references it.
      'astro:build:done': async ({ dir }) => {
        if (!isOnionBuild) return;
        const root = fileURLToPath(dir);
        const assets = await readdir(join(root, '_astro'));
        const chunks = assets.filter(
          (name) => name.startsWith('Comments.') && name.endsWith('.js'),
        );
        if (chunks.length === 0) return;
        /** @type {(path: string) => Promise<string[]>} */
        const walk = async (path) => {
          const entries = await readdir(path, { withFileTypes: true });
          const files = [];
          for (const entry of entries) {
            const child = join(path, entry.name);
            if (entry.isDirectory()) files.push(...(await walk(child)));
            else if (entry.name.endsWith('.html')) files.push(child);
          }
          return files;
        };
        for (const html of await walk(root)) {
          const content = await readFile(html, 'utf8');
          for (const chunk of chunks) {
            if (content.includes(chunk)) {
              throw new Error(`onion build still references ${chunk}`);
            }
          }
        }
        for (const chunk of chunks) await rm(join(root, '_astro', chunk));
      },
    },
  };
}

/** @returns {import('astro').AstroIntegration} */
function pagefindIntegration() {
  return {
    name: 'pagefind',
    hooks: {
      'astro:build:done': ({ dir }) =>
        new Promise((resolve, reject) => {
          const child = spawn(process.execPath, [pagefindBin, '--site', fileURLToPath(dir)], {
            stdio: 'inherit',
          });
          child.on('error', reject);
          child.on('exit', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`pagefind exited with ${code}`));
          });
        }),
    },
  };
}

/** @type {import('@astrojs/markdown-remark').RemarkPlugin<[]>} */
const addNotProseToLinkCards = () => (tree) => {
  for (const node of tree.children) {
    if (node.type === 'html') {
      node.value = node.value.replace(
        'class="remark-link-card-plus__container"',
        'class="not-prose remark-link-card-plus__container"',
      );
    }
  }
};

/** @type {import('@astrojs/markdown-remark').RehypePlugin<[import('rehype-toc').Options]>} */
// @ts-expect-error rehype-toc's declarations use Unified 9, while Astro's processor uses Unified 11.
const rehypeTocPlugin = rehypeToc;

// https://astro.build/config
export default defineConfig({
  site: siteConfig.siteUrl,
  trailingSlash: 'always',
  ...(isOnionBuild ? {} : { adapter: cloudflare() }),

  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkGfm,
        remarkGithubAlerts,
        [remarkLinkCard, { cache: true, shortenUrl: true, thumbnailPosition: 'right' }],
        addNotProseToLinkCards,
      ],
      rehypePlugins: [
        [rehypeExternalLinks, { target: '_blank', rel: ['noopener', 'noreferrer'] }],
        rehypeSlug,
        [
          rehypeTocPlugin,
          {
            headings: ['h2', 'h3'],
            cssClasses: {
              toc: 'toc not-prose',
              list: 'toc-list',
              listItem: 'toc-item',
              link: 'toc-link',
            },
            customizeTOC: (/** @type {import('rehype-toc').HtmlElementNode} */ toc) => ({
              type: 'element',
              tagName: 'details',
              properties: {
                'data-pagefind-ignore': '',
                open: 'open',
                className: 'toc-shell',
              },
              children: [
                {
                  type: 'element',
                  tagName: 'summary',
                  properties: { className: 'toc-summary' },
                  children: [
                    { type: 'text', value: '目次' },
                    {
                      type: 'element',
                      tagName: 'span',
                      properties: {
                        className: 'icon-[mdi--chevron-down] toc-chevron',
                        ariaHidden: 'true',
                      },
                      children: [],
                    },
                  ],
                },
                toc,
              ],
            }),
          },
        ],
        [
          rehypeAutolinkHeadings,
          {
            behavior: 'append',
            properties: {
              className: ['heading-anchor'],
              ariaLabel: '見出しへのリンク',
              tabIndex: 0,
            },
            content: {
              type: 'element',
              tagName: 'span',
              properties: {
                className: ['icon-[mdi--link-variant]'],
                ariaHidden: 'true',
              },
              children: [],
            },
          },
        ],
      ],
    }),
  },

  fonts: [
    {
      cssVariable: '--font-noto-sans-jp',
      name: 'Noto Sans JP',
      provider: fontProviders.google(),
      weights: ['300 700'],
      subsets: ['latin', 'japanese'],
    },
  ],

  vite: {
    build: {
      assetsInlineLimit: (filePath) => (/\.(?:m?js)$/.test(filePath) ? false : undefined),
    },
    plugins: [tailwindcss()],
  },

  integrations: [
    ogImageIntegration,
    expressiveCode({
      themes: ['github-light', 'github-dark'],
      useDarkModeMediaQuery: false,
      themeCssSelector: (theme) => (theme.type === 'dark' ? '.dark' : false),
      defaultProps: {
        wrap: true,
      },
    }),
    mdx(),
    sitemap(),
    pagefindIntegration(),
    onionCleanupIntegration(),
  ],
});
