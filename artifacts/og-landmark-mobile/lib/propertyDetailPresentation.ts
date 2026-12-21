export type PropertyDetailMetadataSource = {
  description?: string | null;
  features?: string[] | null;
  amenities?: string[] | null;
  documents?: string[] | null;
  ownershipStatus?: string | null;
  isNegotiable?: boolean | null;
  propertyDetails?: Record<string, unknown> | null;
  media?: {
    documents?: Array<{ name?: string | null; type?: string | null }>;
  } | null;
};

export type PropertyDetailMetadata = {
  isNegotiable: boolean;
  ownershipStatus?: string;
  features: string[];
  documents: string[];
};

function asTrimmedString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean),
  )];
}

export function getPropertyDetailMetadata(source: PropertyDetailMetadataSource): PropertyDetailMetadata {
  const details = source.propertyDetails ?? {};
  const description = source.description ?? '';
  const ownershipFromDescription = description.match(/(?:^|\n)\s*Ownership:\s*([^\n]+)/i)?.[1]?.trim();
  const documentsFromDescription = description.match(/(?:^|\n)\s*Documents:\s*([^\n]+)/i)?.[1]
    ?.split(',')
    .map((item) => item.trim())
    .filter(Boolean) ?? [];
  const directDocuments = asStringList(source.documents);
  const detailDocuments = asStringList(details.documents);
  const mediaDocuments = (source.media?.documents ?? [])
    .map((document) => asTrimmedString(document.name) ?? asTrimmedString(document.type))
    .filter((document): document is string => Boolean(document));

  const detailNegotiable = typeof source.isNegotiable === 'boolean'
    ? source.isNegotiable
    : details.isNegotiable;
  const isNegotiable = typeof detailNegotiable === 'boolean'
    ? detailNegotiable
    : /\bprice\s+is\s+negotiable\b/i.test(description);

  return {
    isNegotiable,
    ownershipStatus: asTrimmedString(source.ownershipStatus) ?? asTrimmedString(details.ownershipStatus) ?? ownershipFromDescription,
    features: asStringList(source.features).length
      ? asStringList(source.features)
      : asStringList(details.features).length
        ? asStringList(details.features)
        : asStringList(source.amenities),
    documents: directDocuments.length
      ? directDocuments
      : detailDocuments.length
        ? detailDocuments
        : mediaDocuments.length
          ? mediaDocuments
          : documentsFromDescription,
  };
}

export function getPropertyDescriptionForDisplay(description: string | null | undefined): string {
  return (description ?? '')
    .split(/\n\s*\n/)
    .map((section) => section.trim())
    .filter(Boolean)
    .filter((section) => !/^(?:features|ownership|documents)\s*:/i.test(section))
    .filter((section) => !/^price\s+is\s+negotiable\b/i.test(section))
    .join('\n\n');
}
