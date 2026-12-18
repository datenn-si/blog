import assert from 'node:assert/strict';
import test from 'node:test';

import { postMarkdown, postMarkdownUrl } from './post-markdown.ts';

function post() {
  return {
    id: 'hello world',
    body: '## Body\n\nText.\n',
    data: {
      title: 'Title: "quoted"',
      author: 'datenn-si',
      category: 'Web開発',
      tags: ['Astro'],
      published: new Date('2026-10-24T00:00:00Z'),
    },
  };
}

test('markdown url is served by this site', () => {
  assert.equal(postMarkdownUrl(post()), '/posts/hello%20world.md');
});

test('markdown includes frontmatter and body', () => {
  assert.equal(
    postMarkdown(post()),
    [
      '---',
      'title: "Title: \\"quoted\\""',
      'author: "datenn-si"',
      'category: "Web開発"',
      'tags: ["Astro"]',
      'published: 2026-10-24',
      '---',
      '',
      '## Body',
      '',
      'Text.',
      '',
    ].join('\n'),
  );
});
