type MarkdownPost = {
  id: string;
  body?: string;
  data: {
    title: string;
    description?: string;
    author: string;
    category: string;
    tags: string[];
    published: Date;
    updated?: Date;
  };
};

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function postMarkdownUrl(post: MarkdownPost): string {
  return `/posts/${encodeURIComponent(post.id)}.md`;
}

export function postMarkdown(post: MarkdownPost): string {
  const { title, description, author, category, tags, published, updated } = post.data;
  const frontmatter = [
    `title: ${JSON.stringify(title)}`,
    ...(description ? [`description: ${JSON.stringify(description)}`] : []),
    `author: ${JSON.stringify(author)}`,
    `category: ${JSON.stringify(category)}`,
    `tags: ${JSON.stringify(tags)}`,
    `published: ${isoDate(published)}`,
    ...(updated ? [`updated: ${isoDate(updated)}`] : []),
  ];
  return `---\n${frontmatter.join('\n')}\n---\n\n${(post.body ?? '').trim()}\n`;
}
