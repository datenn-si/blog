import { getCollection, getEntry } from 'astro:content';
import type { APIRoute, GetStaticPaths } from 'astro';

import { postMarkdown } from '@/lib/post-markdown';

export const prerender = true;

export const getStaticPaths = (async () => {
  const posts = await getCollection('posts');
  return posts.map((post) => ({ params: { slug: post.id } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug;
  if (!slug) return new Response('Not found', { status: 404 });

  const post = await getEntry('posts', slug);
  if (!post) return new Response('Not found', { status: 404 });

  return new Response(postMarkdown(post), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
