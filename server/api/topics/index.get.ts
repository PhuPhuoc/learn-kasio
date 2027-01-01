export default defineEventHandler((event) => {
  requireUser(event);
  const manifest = publicManifest();
  return {
    topics: manifest.topics.map((t: any) => ({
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
