export default defineEventHandler((event) => {
  const user = requireUser(event);
  const manifest = publicManifest();
  const allowedIds = accessibleTopicIds(user);
  return {
    topics: manifest.topics.filter((t: any) => allowedIds.has(t.id)).map((t: any) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      order: t.order,
      theme: t.theme,
      sectionLabel: t.sectionLabel,
      sectionLabelPlural: t.sectionLabelPlural,
      lessonLabel: t.lessonLabel,
      stats: t.stats,
    })),
  };
});
