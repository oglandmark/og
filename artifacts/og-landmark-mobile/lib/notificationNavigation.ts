export type NotificationRouteInput = {
  deepLink?: string | null;
  entityType?: string | null;
  entityId?: string | number | null;
  propertyId?: string | number | null;
  projectId?: string | number | null;
  announcementId?: string | number | null;
};

export type NotificationDestination =
  | string
  | { pathname: string; params: { id: string } };

function detailDestination(type: string, id: string | number | null | undefined): NotificationDestination | null {
  if (id === null || id === undefined || String(id).trim() === '') return null;
  return { pathname: `/${type}/[id]`, params: { id: String(id) } };
}

function decodeRouteId(encodedId: string): string | null {
  try {
    return decodeURIComponent(encodedId);
  } catch {
    return null;
  }
}

function destinationFromDeepLink(path: string): NotificationDestination | null {
  if (path === '/' || path === '/home' || path === '/(tabs)/home') return '/(tabs)';
  if (path === '/settings/profile') return '/(tabs)/profile';
  if (path === '/notifications') return null;
  if (path === '/my-properties' || path.startsWith('/my-properties/')) return '/my-properties';

  const propertyMatch = path.match(/^\/property\/([^/]+)$/);
  if (propertyMatch) {
    const id = decodeRouteId(propertyMatch[1]);
    return id ? detailDestination('property', id) : null;
  }
  const projectMatch = path.match(/^\/project\/([^/]+)$/);
  if (projectMatch) {
    const id = decodeRouteId(projectMatch[1]);
    return id ? detailDestination('project', id) : null;
  }
  const announcementMatch = path.match(/^\/announcements\/([^/]+)$/);
  if (announcementMatch) {
    const id = decodeRouteId(announcementMatch[1]);
    return id ? detailDestination('announcements', id) : null;
  }

  const validStaticRoutes = new Set([
    '/(tabs)',
    '/(tabs)/profile',
    '/(tabs)/messages',
    '/settings/account',
    '/settings/notifications',
    '/agent/visits',
    '/agent/communications',
    '/agent/progress',
    '/admin/properties',
    '/admin/notifications',
    '/admin/users',
  ]);
  return validStaticRoutes.has(path) ? path : null;
}

export function resolveNotificationDestination(
  item: NotificationRouteInput,
): NotificationDestination | null {
  const deepLink = item.deepLink?.trim();
  if (deepLink?.startsWith('/')) {
    const path = deepLink.split(/[?#]/, 1)[0] ?? '';
    return destinationFromDeepLink(path);
  }

  const entityId = item.entityId;
  if (item.propertyId !== null && item.propertyId !== undefined) {
    return detailDestination('property', item.propertyId);
  }
  if (item.projectId !== null && item.projectId !== undefined) {
    return detailDestination('project', item.projectId);
  }
  if (item.announcementId !== null && item.announcementId !== undefined) {
    return detailDestination('announcements', item.announcementId);
  }
  if (item.entityType === 'property') return detailDestination('property', entityId);
  if (item.entityType === 'project') return detailDestination('project', entityId);
  if (item.entityType === 'announcement') return detailDestination('announcements', entityId);
  return null;
}
