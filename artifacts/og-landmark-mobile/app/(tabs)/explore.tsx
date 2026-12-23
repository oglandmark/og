/**
 * OG Landmark — Explore / Search / Discovery
 * Comprehensive upgrade: multi-select filters, filter chips, Buy/Rent toggle,
 * quick filters, save search, recent searches, recently viewed, map view,
 * agriculture/plot/commercial specific filters, seller type, verified only.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, FlatList, Image, Modal, Platform, Pressable,
  ScrollView, StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
// BlurView removed — crashes Android
import { PropertyCard } from '@/components/PropertyCard';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupOptionStyle, popupScrimColor } from '@/components/PopupGlassSurface';
import { properties, apiPropertyToProperty } from '@/lib/properties';
import {
  filterDeletedDemoProjects,
  filterVisibleDemoProperties,
  isAdminApprovedProperty,
  keepCachedPropertiesWhenRemoteIsEmpty,
  replacePropertiesFromSuccessfulPublicFeed,
} from '@/lib/demoPropertyVisibility';
import { getPropertiesPage } from '@/lib/api';
import { useColors } from '@/hooks/useColors';
import brandColors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { projects as staticProjects } from '@/lib/projects';
import { getAllPublicProjects, type DeveloperProject } from '@/lib/developerStore';
import { saveSearch, getSavedSearches } from '@/lib/savedSearchesStore';
import { addRecentSearch, getRecentSearches, clearRecentSearches, removeRecentSearch } from '@/lib/recentSearchesStore';
import { getVisitHistory, type VisitRecord } from '@/lib/visitHistoryStore';
import { useAuth } from '@/context/AuthContext';
import { getExploreRegisteredCityCenter } from '@/lib/exploreMapRegion';
import { useDemoPropertyVisibility } from '@/context/DemoPropertyVisibilityContext';
import { useTabBarScrollHandler } from '@/context/TabBarScrollContext';
import { ExploreMapView, type MapBounds } from '@/components/ExploreMapView';
import { haversineDistance, formatDistance } from '@/lib/locationService';
import {
  fetchAutocompleteSuggestions,
  fetchPlaceDetails,
  type AutocompleteSuggestion,
} from '@/lib/geocodingService';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ── Property type for TypeScript ─────────────────────────────────────────────
type Property = (typeof properties)[number];

// ── Constants ─────────────────────────────────────────────────────────────────

const ALL_PROPERTY_TYPES = ['House', 'Apartment', 'Plot', 'Commercial', 'Agriculture Land', 'Farmhouse', 'Industrial', 'Warehouse', 'Office', 'Building', 'Other'];
const CITIES = ['Okara', 'Depalpur', 'Renala Khurd', 'Hujra Shah Muqeem', 'Basirpur', 'Haveli Lakha'];
const AREA_UNITS = ['Marla', 'Kanal', 'Sq Ft', 'Sq Yard', 'Acre'];

const PRICE_PRESETS_SALE = [
  { label: 'Under 50L',    min: 0,         max: 5000000   },
  { label: '50L – 1 Cr',  min: 5000000,   max: 10000000  },
  { label: '1 – 2 Cr',    min: 10000000,  max: 20000000  },
  { label: '2 – 5 Cr',    min: 20000000,  max: 50000000  },
  { label: '5 – 10 Cr',   min: 50000000,  max: 100000000 },
  { label: '10 Cr+',      min: 100000000, max: 0         },
];
const PRICE_PRESETS_RENT = [
  { label: 'Under 15K',   min: 0,      max: 15000  },
  { label: '15K – 30K',   min: 15000,  max: 30000  },
  { label: '30K – 60K',   min: 30000,  max: 60000  },
  { label: '60K – 1L',    min: 60000,  max: 100000 },
  { label: '1L+',         min: 100000, max: 0      },
];

const BEDROOM_OPTIONS  = [0, 1, 2, 3, 4, 5, 6];
const BATHROOM_OPTIONS = [0, 1, 2, 3, 4, 5];
const FURNISHING_OPTS  = ['Any', 'Furnished', 'Semi-Furnished', 'Unfurnished'];
const CONSTRUCTION_AGE = ['Any', 'New', '1–5 Years', '5–10 Years', '10+ Years'];
const FLOORS_OPTS      = ['Any', 'Ground', 'Single Storey', 'Double Storey', 'Multi Storey'];
const PARKING_OPTS     = [0, 1, 2, 3];
const CONDITION_OPTS   = ['Any', 'New Construction', 'Ready to Move', 'Under Construction', 'Possession Available', 'Recently Renovated'];

const PLOT_CATEGORIES = ['Residential Plot', 'Commercial Plot', 'Industrial Plot', 'Agricultural Plot'];
const PLOT_FEATURES   = ['Corner', 'Park Facing', 'Main Boulevard', 'Main Road', 'Near Mosque', 'Near School', 'Near Commercial Area', 'Possession Available', 'Balloted', 'Developed', 'Development Charges Paid'];

const COMMERCIAL_TYPES    = ['Shop', 'Office', 'Plaza', 'Building', 'Warehouse', 'Factory', 'Commercial Plot', 'Showroom', 'Hotel', 'Other'];
const COMMERCIAL_FEATURES = ['Main Road', 'Main Boulevard', 'Corner', 'Parking', 'Basement', 'Ground Floor', 'Lift', 'Electricity', 'Gas', 'Generator', 'CCTV', 'Security', 'Washrooms', 'Reception', 'Rental Income Available'];

const AGRI_WATER      = ['Nehri Water', 'Tube Well', 'Solar Tube Well', 'Canal Access', 'Water Available'];
const AGRI_ELECTRICITY = ['Electricity Available', 'Transformer Nearby'];
const AGRI_ROAD       = ['Main Road Front', 'Road Access'];
const AGRI_LAND_FEATS = ['Fertile Land', 'Orchard', 'Farmhouse', 'Boundary Wall', 'Residential Construction', 'Agricultural Buildings'];
const AGRI_CROPS      = ['Wheat', 'Rice', 'Maize', 'Sugarcane', 'Potato', 'Orchard', 'Other'];

const AMENITIES_ALL  = ['Electricity', 'Gas', 'Water', 'Sewerage', 'Internet', 'Security', 'CCTV', 'Parking', 'Garden', 'Balcony', 'Terrace', 'Servant Quarter', 'Store Room', 'Drawing Room', 'Dining Room', 'Lift', 'Backup Generator', 'Solar'];
const SELLER_TYPES   = ['Any', 'Owner', 'Verified Owner', 'Agent', 'Verified Agent', 'Developer', 'Verified Developer', 'Company'];
const SELLER_TYPE_LABELS: Record<string, string> = {
  Agent: 'Business Associate',
  'Verified Agent': 'Verified Business Associate',
};
const LISTING_AGE_OPTS = [
  { label: 'Anytime',      value: 0  },
  { label: 'Today',        value: 1  },
  { label: 'Last 3 Days',  value: 3  },
  { label: 'Last 7 Days',  value: 7  },
  { label: 'Last 30 Days', value: 30 },
];

type SortOption = 'recommended' | 'newest' | 'price-low' | 'price-high' | 'area-large' | 'area-small' | 'most-viewed' | 'most-favorited';

const SORT_OPTIONS: { value: SortOption; label: string; icon: string }[] = [
  { value: 'recommended',   label: 'Recommended',      icon: 'star'          },
  { value: 'newest',        label: 'Newest',           icon: 'clock'         },
  { value: 'price-low',     label: 'Price: Low → High', icon: 'trending-down' },
  { value: 'price-high',    label: 'Price: High → Low', icon: 'trending-up'  },
  { value: 'area-large',    label: 'Largest Area',     icon: 'maximize-2'    },
  { value: 'area-small',    label: 'Smallest Area',    icon: 'minimize-2'    },
  { value: 'most-viewed',   label: 'Most Viewed',      icon: 'eye'           },
  { value: 'most-favorited',label: 'Most Favorited',   icon: 'heart'         },
];

// ── Filter state type ─────────────────────────────────────────────────────────

type FilterState = {
  purpose: 'Buy' | 'Rent';
  propertyTypes: string[];
  cities: string[];
  minPrice: string;
  maxPrice: string;
  areaUnit: string;
  minArea: string;
  maxArea: string;
  minBedrooms: number;
  minBathrooms: number;
  furnishing: string;
  constructionAge: string;
  floors: string;
  minParking: number;
  plotCategory: string;
  plotFeatures: string[];
  commercialType: string;
  commercialFeatures: string[];
  agriWater: string[];
  agriElectricity: string[];
  agriRoad: string[];
  agriLandFeatures: string[];
  agriCrop: string[];
  amenities: string[];
  condition: string;
  sellerType: string;
  verifiedOnly: boolean;
  videoOnly: boolean;
  listingAge: number;
  sortBy: SortOption;
};

const emptyFilters: FilterState = {
  purpose: 'Buy',
  propertyTypes: [],
  cities: [],
  minPrice: '',
  maxPrice: '',
  areaUnit: 'Marla',
  minArea: '',
  maxArea: '',
  minBedrooms: 0,
  minBathrooms: 0,
  furnishing: 'Any',
  constructionAge: 'Any',
  floors: 'Any',
  minParking: 0,
  plotCategory: '',
  plotFeatures: [],
  commercialType: '',
  commercialFeatures: [],
  agriWater: [],
  agriElectricity: [],
  agriRoad: [],
  agriLandFeatures: [],
  agriCrop: [],
  amenities: [],
  condition: 'Any',
  sellerType: 'Any',
  verifiedOnly: false,
  videoOnly: false,
  listingAge: 0,
  sortBy: 'newest',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function toMarla(val: number, unit: string): number {
  if (!val) return 0;
  switch (unit) {
    case 'Kanal':   return val * 20;
    case 'Acre':    return val * 160;
    case 'Sq Ft':   return val / 272.25;
    case 'Sq Yard': return val / 30.25;
    default:        return val;
  }
}

function daysSince(iso?: string): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return Number.POSITIVE_INFINITY;
  const date = new Date(d);
  const today = new Date();
  const listingDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.max(0, Math.floor((todayStart - listingDay) / 86400000));
}

function formatPKR(amount: number): string {
  if (amount >= 10000000) return `${(amount / 10000000).toFixed(1).replace(/\.0$/, '')} Cr`;
  if (amount >= 100000)   return `${(amount / 100000).toFixed(0)} L`;
  if (amount >= 1000)     return `${(amount / 1000).toFixed(0)}K`;
  return String(amount);
}

// ── Core filter logic ─────────────────────────────────────────────────────────

function matchesProperty(p: Property, f: FilterState, query: string): boolean {
  // Purpose
  const isPurposeRent = f.purpose === 'Rent';
  if (isPurposeRent && p.status !== 'For Rent') return false;
  if (!isPurposeRent && p.status === 'For Rent') return false;

  // Property type (OR)
  if (f.propertyTypes.length > 0) {
    const typeMatch = f.propertyTypes.some((t) => {
      if (t === 'House')          return ['House', 'Villa', 'Duplex', 'Townhouse', 'Studio'].includes(p.type);
      if (t === 'Plot')           return /plot/i.test(p.type);
      if (t === 'Industrial')     return /industrial|factory|warehouse/i.test(p.type);
      if (t === 'Agriculture Land') return ['Agriculture Land', 'Farm', 'Farm Land'].includes(p.type) || /agricultur|farm land/i.test(p.type);
      if (t === 'Commercial')     return ['Commercial', 'Shop', 'Office', 'Plaza', 'Building', 'Warehouse', 'Showroom', 'Hotel'].includes(p.type) || /commercial|shop|office/i.test(p.type);
      return p.type === t;
    });
    if (!typeMatch) return false;
  }

  // Cities (OR)
  if (f.cities.length > 0) {
    const cityMatch = f.cities.some((c) => p.city.toLowerCase() === c.toLowerCase());
    if (!cityMatch) return false;
  }

  // Text search
  if (query.trim()) {
    const q = query.trim().toLowerCase();
    const searchable = `${p.title} ${p.city} ${p.address} ${p.type} ${String(p.id)}`.toLowerCase();
    const hasMatch = q.split(/\s+/).filter((t) => t.length > 1).some((token) => searchable.includes(token));
    if (!hasMatch) return false;
  }

  // Price
  const minP = Number(f.minPrice) || 0;
  const maxP = Number(f.maxPrice) || 0;
  if (minP && p.price < minP) return false;
  if (maxP && p.price > maxP) return false;

  // Area (normalize to Marla for comparison)
  const propAreaMarla = toMarla(p.area, p.areaUnit ?? 'Marla');
  const minA = toMarla(Number(f.minArea) || 0, f.areaUnit);
  const maxA = toMarla(Number(f.maxArea) || 0, f.areaUnit);
  if (minA && propAreaMarla < minA) return false;
  if (maxA && propAreaMarla > maxA) return false;

  // Residential filters
  const isResidential = ['House', 'Apartment', 'Farmhouse', 'Villa', 'Farm House', 'Duplex', 'Townhouse', 'Studio'].includes(p.type);
  if (isResidential || f.propertyTypes.some((t) => ['House', 'Apartment', 'Farmhouse'].includes(t))) {
    if (f.minBedrooms > 0 && (p.bedrooms ?? 0) < f.minBedrooms) return false;
    if (f.minBathrooms > 0 && (p.bathrooms ?? 0) < f.minBathrooms) return false;
  }

  // Agriculture filters
  const isAgri = p.type === 'Agriculture Land';
  if (isAgri) {
    const agriData = (p as any).agriDetails as { nehriWater?: boolean; tubeWell?: boolean } | undefined;
    if (f.agriWater.length > 0 && agriData) {
      const waterMatch = f.agriWater.some((w) => {
        if (w === 'Nehri Water')     return agriData.nehriWater;
        if (w === 'Tube Well')       return agriData.tubeWell;
        if (w === 'Solar Tube Well') return false;
        return p.amenities?.some((a) => a.toLowerCase().includes(w.toLowerCase()));
      });
      if (!waterMatch) return false;
    }
    if (f.agriLandFeatures.length > 0) {
      const feat = f.agriLandFeatures.some((feat) =>
        p.amenities?.some((a) => a.toLowerCase().includes(feat.toLowerCase()))
      );
      if (!feat) return false;
    }
  }

  // Plot features
  const isPlot = /plot/i.test(p.type);
  if (isPlot && f.plotFeatures.length > 0) {
    const plotMatch = f.plotFeatures.some((feat) =>
      p.amenities?.some((a) => a.toLowerCase().includes(feat.toLowerCase()))
    );
    if (!plotMatch) return false;
  }

  // Commercial features
  const isCommercial = ['Commercial', 'Shop', 'Office', 'Plaza'].includes(p.type) || /commercial/i.test(p.type);
  if (isCommercial && f.commercialFeatures.length > 0) {
    const comMatch = f.commercialFeatures.some((feat) =>
      p.amenities?.some((a) => a.toLowerCase().includes(feat.toLowerCase()))
    );
    if (!comMatch) return false;
  }

  // Amenities (AND — user wants ALL selected amenities)
  if (f.amenities.length > 0) {
    const amenityMatch = f.amenities.every((req) =>
      p.amenities?.some((a) => a.toLowerCase().includes(req.toLowerCase()))
    );
    if (!amenityMatch) return false;
  }

  // Verified only
  if (f.verifiedOnly && !p.verified) return false;

  // Listing age
  if (f.videoOnly && !p.videoUrl) return false;
  if (f.listingAge > 0 && daysSince((p as any).listedDate ?? p.createdAt) >= f.listingAge) return false;

  return true;
}

// ── Active chips builder ───────────────────────────────────────────────────────

type Chip = { label: string; key: string };

function buildChips(f: FilterState, query: string): Chip[] {
  const chips: Chip[] = [];
  if (query.trim()) chips.push({ label: `"${query.trim()}"`, key: 'query' });
  if (f.purpose === 'Rent') chips.push({ label: 'For Rent', key: 'purpose' });
  f.propertyTypes.forEach((t) => chips.push({ label: t, key: `type:${t}` }));
  f.cities.forEach((c) => chips.push({ label: c, key: `city:${c}` }));
  if (f.minPrice || f.maxPrice) {
    const label = f.minPrice && f.maxPrice
      ? `PKR ${formatPKR(Number(f.minPrice))} – ${formatPKR(Number(f.maxPrice))}`
      : f.minPrice ? `From PKR ${formatPKR(Number(f.minPrice))}` : `Up to PKR ${formatPKR(Number(f.maxPrice))}`;
    chips.push({ label, key: 'price' });
  }
  if (f.minArea || f.maxArea) {
    const label = f.minArea && f.maxArea
      ? `${f.minArea} – ${f.maxArea} ${f.areaUnit}`
      : f.minArea ? `${f.minArea}+ ${f.areaUnit}` : `Up to ${f.maxArea} ${f.areaUnit}`;
    chips.push({ label, key: 'area' });
  }
  if (f.minBedrooms > 0) chips.push({ label: `${f.minBedrooms}+ Beds`, key: 'beds' });
  if (f.minBathrooms > 0) chips.push({ label: `${f.minBathrooms}+ Baths`, key: 'baths' });
  if (f.furnishing !== 'Any') chips.push({ label: f.furnishing, key: 'furnishing' });
  if (f.condition !== 'Any') chips.push({ label: f.condition, key: 'condition' });
  if (f.plotCategory) chips.push({ label: f.plotCategory, key: 'plotCat' });
  f.plotFeatures.forEach((feat) => chips.push({ label: feat, key: `pf:${feat}` }));
  if (f.commercialType) chips.push({ label: f.commercialType, key: 'comType' });
  f.commercialFeatures.forEach((feat) => chips.push({ label: feat, key: `cf:${feat}` }));
  f.agriWater.forEach((w) => chips.push({ label: w, key: `aw:${w}` }));
  f.agriLandFeatures.forEach((feat) => chips.push({ label: feat, key: `alf:${feat}` }));
  f.agriCrop.forEach((c) => chips.push({ label: c, key: `ac:${c}` }));
  f.amenities.forEach((a) => chips.push({ label: a, key: `am:${a}` }));
  if (f.sellerType !== 'Any') chips.push({ label: SELLER_TYPE_LABELS[f.sellerType] ?? f.sellerType, key: 'seller' });
  if (f.verifiedOnly) chips.push({ label: 'Verified Only', key: 'verified' });
  if (f.videoOnly) chips.push({ label: 'Video tour', key: 'video' });
  if (f.listingAge > 0) {
    const opt = LISTING_AGE_OPTS.find((o) => o.value === f.listingAge);
    if (opt) chips.push({ label: opt.label, key: 'listingAge' });
  }
  return chips;
}

// ── Sort logic ─────────────────────────────────────────────────────────────────

function sortProperties(props: Property[], sortBy: SortOption): Property[] {
  return [...props].sort((a, b) => {
    switch (sortBy) {
      case 'newest':         return daysSince((a as any).listedDate) - daysSince((b as any).listedDate);
      case 'price-low':      return a.price - b.price;
      case 'price-high':     return b.price - a.price;
      case 'area-large':     return toMarla(b.area, b.areaUnit ?? 'Marla') - toMarla(a.area, a.areaUnit ?? 'Marla');
      case 'area-small':     return toMarla(a.area, a.areaUnit ?? 'Marla') - toMarla(b.area, b.areaUnit ?? 'Marla');
      case 'most-viewed':    return (b.score ?? 0) - (a.score ?? 0);
      case 'most-favorited': return (b.investmentScore ?? 0) - (a.investmentScore ?? 0);
      default:               return Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (b.score ?? 0) - (a.score ?? 0);
    }
  });
}

function uniqueProperties(items: Property[]): Property[] {
  const seen = new Set<string>();
  return items.filter((property) => {
    const key = property.id > 0
      ? String(property.id)
      : `${property.title}|${property.city}|${property.address}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ── Quick filter definitions ───────────────────────────────────────────────────

const EXPLORE_TYPES = [
  { label: 'Houses', type: 'House', icon: 'home' },
  { label: 'Apartments', type: 'Apartment', icon: 'grid' },
  { label: 'Plots', type: 'Plot', icon: 'square' },
  { label: 'Commercial', type: 'Commercial', icon: 'briefcase' },
  { label: 'Agriculture Land', type: 'Agriculture Land', icon: 'sun' },
  { label: 'Shops', type: 'Shop', icon: 'shopping-bag' },
  { label: 'Offices', type: 'Office', icon: 'columns' },
  { label: 'More', type: '', icon: 'more-horizontal' },
] as const;
const TRENDING_SEARCHES = [
  'DHA Lahore', 'Bahria Town', '1 Kanal house',
  'Shops in Saddar', 'Gulshan apartments', 'Blue Area offices',
];

const EXPLORE_PAGE_SIZE = 12;
const LIVE_REFRESH_INTERVAL_MS = 60_000;

function paginationItems(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 3) return [1, 2, 3, 'ellipsis', totalPages];
  if (currentPage >= totalPages - 2) {
    return [1, 'ellipsis', totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

// ══════════════════════════════════════════════════════════════════════════════
// Main screen
// ══════════════════════════════════════════════════════════════════════════════

export default function ExploreScreen() {
  const colors     = useColors();
  const insets     = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const router     = useRouter();
  const navigation = useNavigation();
  const { isLoggedIn, user } = useAuth();
  const registeredCityMapCenter = getExploreRegisteredCityCenter(user?.city);
  const tabBarScrollHandler = useTabBarScrollHandler();

  // Scroll-to-top when user taps the Explore tab icon while already on this screen
  const flatListRef = useRef<FlatList>(null);
  useEffect(() => {
    const unsub = navigation.addListener('tabPress' as any, () => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    });
    return unsub;
  }, [navigation]);
  const params     = useLocalSearchParams<{
    type?: string; search?: string; city?: string; category?: string;
    propertyType?: string;   // comma-separated, e.g. "House" or "Agriculture Land"
    minPrice?: string; maxPrice?: string;
    minArea?: string;  maxArea?: string;
    agriWater?: string; agriRoad?: string;
    verifiedOnly?: string;  // '1' = true
    nearMe?: string; lat?: string; lng?: string; radiusKm?: string;
  }>();
  const incomingNearbySearch = useMemo(() => {
    if (params.nearMe !== '1') return null;
    const lat = Number(params.lat);
    const lng = Number(params.lng);
    const requestedRadius = Number(params.radiusKm);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return null;
    }
    return {
      lat,
      lng,
      radiusKm: Number.isFinite(requestedRadius) ? Math.max(1, Math.min(100, requestedRadius)) : 25,
    };
  }, [params.lat, params.lng, params.nearMe, params.radiusKm]);
  const topInset   = insets.top + (Platform.OS === 'web' ? 67 : 0);

  // ── State ──────────────────────────────────────────────────────────────────

  const [query, setQuery]                     = useState(params.search ?? '');
  const [filters, setFilters]                 = useState<FilterState>(() => {
    const init: FilterState = { ...emptyFilters };
    // Purpose
    if (params.type === 'Rent') init.purpose = 'Rent';
    // Property types — new granular param takes priority over category
    if (params.propertyType) {
      init.propertyTypes = params.propertyType.split(',').map((t) => t.trim());
    } else if (params.category === 'Agriculture Land') {
      init.propertyTypes = ['Agriculture Land'];
    } else if (params.category === 'Homes') {
      init.propertyTypes = ['House'];
    } else if (params.category === 'Plots') {
      init.propertyTypes = ['Plot'];
    } else if (params.category === 'Commercial') {
      init.propertyTypes = ['Commercial'];
    } else if (params.category === 'Industrial') {
      init.propertyTypes = ['Industrial'];
    }
    // Location
    if (params.city) init.cities = [params.city];
    // Price range
    if (params.minPrice) init.minPrice = params.minPrice;
    if (params.maxPrice) init.maxPrice = params.maxPrice;
    // Area range (in Marla)
    if (params.minArea) init.minArea = params.minArea;
    if (params.maxArea) init.maxArea = params.maxArea;
    // Agriculture-specific water / road features
    if (params.agriWater) init.agriWater = params.agriWater.split(',').map((v) => v.trim());
    if (params.agriRoad)  init.agriRoad  = params.agriRoad.split(',').map((v) => v.trim());
    // Verified only
    if (params.verifiedOnly === '1') init.verifiedOnly = true;
    return init;
  });
  const [draftFilters, setDraftFilters]       = useState<FilterState>(filters);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [openSection, setOpenSection]         = useState<string | null>(null);
  const [viewMode, setViewMode]               = useState<'list' | 'map'>(incomingNearbySearch ? 'map' : 'list');
  const [mapScreenOpen, setMapScreenOpen]     = useState(Boolean(incomingNearbySearch));
  const [mapScreenSession, setMapScreenSession] = useState(0);
  const [mapSearchFocused, setMapSearchFocused] = useState(false);
  const [searchFocused, setSearchFocused]     = useState(false);
  const [saveModalOpen, setSaveModalOpen]     = useState(false);
  const [saveName, setSaveName]               = useState('');
  const [recentSearches, setRecentSearches]   = useState<string[]>([]);
  const [savedSearchLabels, setSavedSearchLabels] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed]   = useState<VisitRecord[]>([]);
  const [devProjects, setDevProjects]         = useState<DeveloperProject[]>([]);
  const [devProjectsLoading, setDevProjectsLoading] = useState(true);
  const [devProjectsLoadError, setDevProjectsLoadError] = useState(false);
  const devProjectsLoadedRef = useRef(false);
  const [projectRetryKey, setProjectRetryKey] = useState(0);
  const [isProjectsMode, setIsProjectsMode]   = useState(
    params.category === 'Projects' || params.propertyType === 'Project',
  );
  const { hiddenDemoPropertyIds, deletedDemoProjectIds } = useDemoPropertyVisibility();
  const [allProperties, setAllProperties]     = useState<Property[]>([]);
  const demoVisibleProperties = useMemo(
    () => filterVisibleDemoProperties(allProperties, hiddenDemoPropertyIds),
    [allProperties, hiddenDemoPropertyIds],
  );
  const [mapAreaSearch, setMapAreaSearch]     = useState<{ lat: number; lng: number; radiusKm: number } | null>(incomingNearbySearch);
  const [searchedPlace, setSearchedPlace]     = useState<{ lat: number; lng: number; radiusKm: number; label: string } | null>(null);
  const [placeSuggestions, setPlaceSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [placeSuggestionsLoading, setPlaceSuggestionsLoading] = useState(false);
  const [mapBoundsFilter, setMapBoundsFilter] = useState<MapBounds | null>(null);
  const [geoLoading, setGeoLoading]             = useState(false);
  const [propertyFeedState, setPropertyFeedState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isExploreFocused, setIsExploreFocused] = useState(false);
  const [remoteOffset, setRemoteOffset]         = useState(0);
  const [remoteHasMore, setRemoteHasMore]       = useState(false);
  const [remoteLoadingMore, setRemoteLoadingMore] = useState(false);
  const [currentPage, setCurrentPage]           = useState(1);
  const [refreshing, setRefreshing]             = useState(false);
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const initialParamsCleared = useRef(false);

  useEffect(() => {
    if (!incomingNearbySearch) return;
    setMapAreaSearch(incomingNearbySearch);
    setSearchedPlace(null);
    setMapBoundsFilter(null);
    setCurrentPage(1);
    setViewMode('map');
    setMapScreenSession((session) => session + 1);
    setMapScreenOpen(true);
  }, [incomingNearbySearch]);

  const refreshExplore = useCallback(async () => {
    setRefreshing(true);
    setCurrentPage(1);
    try {
      if (isProjectsMode) {
        const records = await getAllPublicProjects();
        setDevProjects(records);
        setDevProjectsLoadError(false);
        devProjectsLoadedRef.current = true;
        return;
      }
      const radiusLocation = searchedPlace ?? mapAreaSearch;
      const page = radiusLocation
        ? await getPropertiesPage({
            lat: radiusLocation.lat,
            lng: radiusLocation.lng,
            radiusKm: radiusLocation.radiusKm,
            limit: 24,
            offset: 0,
          })
        : mapBoundsFilter
          ? await getPropertiesPage({
              minLat: mapBoundsFilter.south,
              maxLat: mapBoundsFilter.north,
              minLng: mapBoundsFilter.west,
              maxLng: mapBoundsFilter.east,
              limit: 24,
              offset: 0,
            })
          : await getPropertiesPage({ limit: 24, offset: 0 });
      setPropertyFeedState('ready');
      const remote = uniqueProperties(page.items
        .filter(isAdminApprovedProperty)
        .map(apiPropertyToProperty));
      setAllProperties((current) => {
        if ((radiusLocation || mapBoundsFilter) && remote.length === 0) return current;
        return replacePropertiesFromSuccessfulPublicFeed(current, remote);
      });
      setRemoteOffset(page.items.length);
      setRemoteHasMore(page.hasMore);
    } catch (error) {
      // Keep the current results visible when a manual refresh is offline.
      if (!isProjectsMode) {
        setPropertyFeedState('error');
        console.warn('[Explore] Could not load the live property feed.', error);
      }
    } finally {
      setRefreshing(false);
    }
  }, [isProjectsMode, searchedPlace, mapAreaSearch, mapBoundsFilter]);

  useEffect(() => {
    if (initialParamsCleared.current) return;
    const hasInitialParams = Object.values(params).some((value) => value !== undefined && value !== '');
    if (!hasInitialParams) return;
    initialParamsCleared.current = true;
    router.setParams({
      type: undefined,
      search: undefined,
      city: undefined,
      category: undefined,
      propertyType: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      minArea: undefined,
      maxArea: undefined,
      agriWater: undefined,
      agriRoad: undefined,
      verifiedOnly: undefined,
      nearMe: undefined,
      lat: undefined,
      lng: undefined,
      radiusKm: undefined,
    });
  }, [params, router]);

  // ── Effects ────────────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    const idleTask = requestIdleCallback(() => {
      getRecentSearches().then((items) => { if (!cancelled) setRecentSearches(items); }).catch(() => {});
      getSavedSearches()
        .then((ss) => { if (!cancelled) setSavedSearchLabels(ss.slice(0, 4).map((s) => s.label)); })
        .catch(() => {});
      getVisitHistory()
        .then((h) => { if (!cancelled) setRecentlyViewed(h.slice(0, 6)); })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
      cancelIdleCallback(idleTask);
    };
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    let loading = false;
    const refreshProjects = async (showLoading: boolean) => {
      if (!active || loading) return;
      loading = true;
      if (showLoading && !devProjectsLoadedRef.current) setDevProjectsLoading(true);
      try {
        let lastError: unknown;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          if (!active) return;
          try {
            const records = await getAllPublicProjects();
            if (!active) return;
            devProjectsLoadedRef.current = true;
            setDevProjects(records);
            setDevProjectsLoadError(false);
            return;
          } catch (error: unknown) {
            lastError = error;
          }
          if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 700));
        }
        if (!active) return;
        if (lastError) {
          setDevProjectsLoadError(true);
        }
      } finally {
        if (active) setDevProjectsLoading(false);
        loading = false;
      }
    };

    void refreshProjects(true);
    const interval = setInterval(() => void refreshProjects(false), LIVE_REFRESH_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshProjects(false);
    });
    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [projectRetryKey]));

  useEffect(() => {
    if (!isExploreFocused) return;
    const radiusLocation = searchedPlace ?? mapAreaSearch;
    const isFilteredSearch = Boolean(radiusLocation || mapBoundsFilter);
    const fetchPage = () => radiusLocation
      ? getPropertiesPage({
          lat: radiusLocation.lat,
          lng: radiusLocation.lng,
          radiusKm: radiusLocation.radiusKm,
          limit: 24,
          offset: 0,
        })
      : mapBoundsFilter
        ? getPropertiesPage({
            minLat: mapBoundsFilter.south,
            maxLat: mapBoundsFilter.north,
            minLng: mapBoundsFilter.west,
            maxLng: mapBoundsFilter.east,
            limit: 24,
            offset: 0,
          })
        : getPropertiesPage({ limit: 24, offset: 0 });
    let cancelled = false;
    let loading = false;
    let firstLoad = true;
    const refreshProperties = async () => {
      if (cancelled || loading) return;
      loading = true;
      if (firstLoad) setGeoLoading(true);
      try {
        const page = await fetchPage();
        if (!cancelled) {
        setPropertyFeedState('ready');
        // Empty successful responses are authoritative for the public feed;
        // only filtered searches may preserve cached nearby results.
        const remote = uniqueProperties(page.items
          .filter(isAdminApprovedProperty)
          .map(apiPropertyToProperty));
          setAllProperties((current) => isFilteredSearch
            ? keepCachedPropertiesWhenRemoteIsEmpty(current, remote)
            : replacePropertiesFromSuccessfulPublicFeed(current, remote));
          setRemoteOffset(page.items.length);
          setRemoteHasMore(page.hasMore);
        }
      } catch (error) {
        if (!cancelled) {
          setPropertyFeedState('error');
          console.warn('[Explore] Could not load the live property feed.', error);
        }
      } finally {
        if (!cancelled && firstLoad) setGeoLoading(false);
        firstLoad = false;
        loading = false;
      }
    };
    const idleTask = requestIdleCallback(() => {
      void refreshProperties();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshProperties();
    }, LIVE_REFRESH_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshProperties();
    });

    return () => {
      cancelled = true;
      clearInterval(interval);
      appStateSubscription.remove();
      cancelIdleCallback(idleTask);
    };
  }, [isExploreFocused, searchedPlace, mapAreaSearch, mapBoundsFilter]);

  useEffect(() => {
    const text = query.trim();
    if (!searchFocused || text.length < 2) {
      setPlaceSuggestions([]);
      setPlaceSuggestionsLoading(false);
      return;
    }

    let cancelled = false;
    const timeout = setTimeout(async () => {
      setPlaceSuggestionsLoading(true);
      const results = await fetchAutocompleteSuggestions(text);
      if (!cancelled) {
        setPlaceSuggestions(results.slice(0, 5));
        setPlaceSuggestionsLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query, searchFocused]);

  // ── Memos ──────────────────────────────────────────────────────────────────

  const filteredProperties = useMemo(() => {
    let matched = demoVisibleProperties.filter((p) => matchesProperty(p, filters, query));

    // GPS or searched-place radius filter
    const radiusLocation = searchedPlace ?? mapAreaSearch;
    if (radiusLocation) {
      matched = matched
        .map((p) => {
          const pLat = (p as any).lat ?? (p as any).latitude;
          const pLng = (p as any).lng ?? (p as any).longitude;
          if (!pLat || !pLng) return null;
          const dist = haversineDistance(radiusLocation.lat, radiusLocation.lng, Number(pLat), Number(pLng));
          if (dist > radiusLocation.radiusKm) return null;
          return { ...p, _distKm: dist, _distLabel: formatDistance(dist) };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => a._distKm - b._distKm) as typeof matched;
    }

    // Optional map bounds filter retained for existing saved map state.
    if (mapBoundsFilter && !radiusLocation) {
      const { north, south, east, west } = mapBoundsFilter;
      matched = matched.filter((p) => {
        const pLat = Number((p as any).lat ?? (p as any).latitude ?? 0);
        const pLng = Number((p as any).lng ?? (p as any).longitude ?? 0);
        return pLat >= south && pLat <= north && pLng >= west && pLng <= east;
      });
    }

    return radiusLocation ? matched : sortProperties(matched, filters.sortBy);
  }, [demoVisibleProperties, filters, query, searchedPlace, mapAreaSearch, mapBoundsFilter]);

  const loadedPages = Math.ceil(filteredProperties.length / EXPLORE_PAGE_SIZE);
  const totalPages = Math.max(1, loadedPages + (remoteHasMore ? 1 : 0));
  const visibleProperties = useMemo(
    () => filteredProperties.slice(
      (currentPage - 1) * EXPLORE_PAGE_SIZE,
      currentPage * EXPLORE_PAGE_SIZE,
    ),
    [filteredProperties, currentPage],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [query, filters, searchedPlace, mapAreaSearch, mapBoundsFilter, viewMode]);

  const draftResultCount = useMemo(
    () => demoVisibleProperties.filter((p) => matchesProperty(p, draftFilters, query)).length,
    [demoVisibleProperties, draftFilters, query],
  );

  const activeChips = useMemo(() => buildChips(filters, query), [filters, query]);

  const activeFilterCount = activeChips.length
    + Number(Boolean(searchedPlace || mapAreaSearch || mapBoundsFilter));
  const hasActiveFilters = activeFilterCount > 0;

  const loadMoreProperties = useCallback(async (): Promise<boolean> => {
    if (remoteLoadingMore || !remoteHasMore || isProjectsMode || viewMode !== 'list') return false;
    setRemoteLoadingMore(true);
    const radiusLocation = searchedPlace ?? mapAreaSearch;
    const geoFilters = radiusLocation
      ? { lat: radiusLocation.lat, lng: radiusLocation.lng, radiusKm: radiusLocation.radiusKm }
      : mapBoundsFilter
        ? {
            minLat: mapBoundsFilter.south,
            maxLat: mapBoundsFilter.north,
            minLng: mapBoundsFilter.west,
            maxLng: mapBoundsFilter.east,
          }
        : {};
    try {
      const page = await getPropertiesPage({ ...geoFilters, limit: 24, offset: remoteOffset });
      setAllProperties((current) => uniqueProperties([
        ...current,
        ...page.items.map(apiPropertyToProperty),
      ]));
      setRemoteOffset((current) => current + page.items.length);
      setRemoteHasMore(page.hasMore);
      return page.items.length > 0;
    } catch {
      // The already loaded page remains usable; the next scroll can retry.
      return false;
    } finally {
      setRemoteLoadingMore(false);
    }
  }, [
    remoteLoadingMore, remoteHasMore, isProjectsMode, viewMode,
    searchedPlace, mapAreaSearch, mapBoundsFilter, remoteOffset,
  ]);

  const handlePageChange = useCallback(async (page: number) => {
    if (page < 1 || page === currentPage || isProjectsMode || viewMode !== 'list') return;

    const loadedPageCount = Math.ceil(filteredProperties.length / EXPLORE_PAGE_SIZE);
    if (page > loadedPageCount && remoteHasMore) {
      const loaded = await loadMoreProperties();
      if (!loaded) return;
    }

    setCurrentPage(page);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [
    currentPage, filteredProperties.length, isProjectsMode, viewMode,
    remoteHasMore, loadMoreProperties,
  ]);

  // Track which quick-filter sections have active state (for chip highlight)
  const activeFilterSections = useMemo(() => {
    const s = new Set<string>();
    if (filters.purpose === 'Rent') s.add('purpose');
    if (filters.minPrice || filters.maxPrice) s.add('price');
    if (filters.propertyTypes.length > 0) s.add('type');
    if (filters.cities.length > 0) s.add('location');
    if (filters.minBedrooms > 0 || filters.minBathrooms > 0) s.add('beds');
    if (filters.minArea || filters.maxArea) s.add('size');
    if (filters.verifiedOnly) s.add('verified');
    if (filters.videoOnly) s.add('video');
    if (filters.listingAge === 1) s.add('newToday');
    return s;
  }, [filters]);

  // Detect which property types are selected (for conditional filter sections)
  const selectedTypes = draftFilters.propertyTypes;
  const isResidentialDraft  = selectedTypes.length === 0 || selectedTypes.some((t) => ['House', 'Apartment', 'Farmhouse'].includes(t));
  const isPlotDraft         = selectedTypes.some((t) => t === 'Plot') || (selectedTypes.length === 0);
  const isCommercialDraft   = selectedTypes.some((t) => ['Commercial', 'Office', 'Building', 'Warehouse'].includes(t)) || selectedTypes.length === 0;
  const isAgriDraft         = selectedTypes.some((t) => t === 'Agriculture Land') || selectedTypes.length === 0;

  // ── Handlers ───────────────────────────────────────────────────────────────

  const openMapScreen = useCallback(() => {
    setMapScreenSession((session) => session + 1);
    setMapScreenOpen(true);
  }, []);

  const handleSearchSubmit = useCallback(() => {
    if (query.trim()) {
      addRecentSearch(query.trim()).then(() => getRecentSearches().then(setRecentSearches));
    }
    setSearchFocused(false);
    searchRef.current?.blur();
  }, [query]);

  const removeChip = useCallback((key: string) => {
    setFilters((prev) => {
      const next = { ...prev };
      if (key === 'query') { setQuery(''); return next; }
      if (key === 'purpose') next.purpose = 'Buy';
      if (key === 'price') { next.minPrice = ''; next.maxPrice = ''; }
      if (key === 'area') { next.minArea = ''; next.maxArea = ''; }
      if (key === 'beds') next.minBedrooms = 0;
      if (key === 'baths') next.minBathrooms = 0;
      if (key === 'furnishing') next.furnishing = 'Any';
      if (key === 'condition') next.condition = 'Any';
      if (key === 'plotCat') next.plotCategory = '';
      if (key === 'comType') next.commercialType = '';
      if (key === 'seller') next.sellerType = 'Any';
      if (key === 'verified') next.verifiedOnly = false;
      if (key === 'video') next.videoOnly = false;
      if (key === 'listingAge') next.listingAge = 0;
      if (key.startsWith('type:'))  next.propertyTypes = prev.propertyTypes.filter((t) => `type:${t}` !== key);
      if (key.startsWith('city:'))  next.cities = prev.cities.filter((c) => `city:${c}` !== key);
      if (key.startsWith('pf:'))    next.plotFeatures = prev.plotFeatures.filter((f) => `pf:${f}` !== key);
      if (key.startsWith('cf:'))    next.commercialFeatures = prev.commercialFeatures.filter((f) => `cf:${f}` !== key);
      if (key.startsWith('aw:'))    next.agriWater = prev.agriWater.filter((w) => `aw:${w}` !== key);
      if (key.startsWith('alf:'))   next.agriLandFeatures = prev.agriLandFeatures.filter((f) => `alf:${f}` !== key);
      if (key.startsWith('ac:'))    next.agriCrop = prev.agriCrop.filter((c) => `ac:${c}` !== key);
      if (key.startsWith('am:'))    next.amenities = prev.amenities.filter((a) => `am:${a}` !== key);
      return next;
    });
  }, []);

  const resetAllFilters = useCallback(() => {
    setFilters({ ...emptyFilters });
    setDraftFilters({ ...emptyFilters });
    setQuery('');
    setIsProjectsMode(false);
    setSearchedPlace(null);
    setMapAreaSearch(null);
    setMapBoundsFilter(null);
    setCurrentPage(1);
    setRemoteOffset(0);
    setRemoteHasMore(false);
  }, []);

  const resetExploreStateOnBlur = useCallback(() => {
    setFilters({ ...emptyFilters });
    setDraftFilters({ ...emptyFilters });
    setQuery('');
    setIsProjectsMode(false);
    setSearchedPlace(null);
    setMapAreaSearch(null);
    setMapBoundsFilter(null);
    setViewMode('list');
    setMapScreenOpen(false);
    setFilterSheetOpen(false);
    setOpenSection(null);
    setSearchFocused(false);
    setMapSearchFocused(false);
    setGeoLoading(false);
    setPropertyFeedState('loading');
    setRemoteOffset(0);
    setRemoteHasMore(false);
    setRemoteLoadingMore(false);
    setCurrentPage(1);
  }, []);

  useFocusEffect(useCallback(() => {
    setIsExploreFocused(true);
    return () => {
      setIsExploreFocused(false);
      resetExploreStateOnBlur();
    };
  }, [resetExploreStateOnBlur]));

  const handlePlaceSuggestion = useCallback(async (suggestion: AutocompleteSuggestion) => {
    const details = await fetchPlaceDetails(suggestion.placeId);
    if (!details) {
      Alert.alert(
        'Location unavailable',
        'We could not load this place. Check your internet connection and try again.',
      );
      return;
    }

    const label = details.name || suggestion.mainText;
    setQuery(label);
    setPlaceSuggestions([]);
    setSearchFocused(false);
    searchRef.current?.blur();
    setSearchedPlace({
      lat: details.latitude,
      lng: details.longitude,
      radiusKm: 25,
      label,
    });
    setMapAreaSearch(null);
    setMapBoundsFilter(null);
    setViewMode('map');
    openMapScreen();
    addRecentSearch(label).then(() => getRecentSearches().then(setRecentSearches)).catch(() => undefined);
  }, [openMapScreen]);

  const openFilterSheet = useCallback((section?: string) => {
    setDraftFilters({ ...filters });
    setOpenSection(section ?? null);
    setFilterSheetOpen(true);
  }, [filters]);

  const applyFilters = useCallback(() => {
    setFilters(draftFilters);
    setFilterSheetOpen(false);
  }, [draftFilters]);

  const closeMapScreen = useCallback(() => {
    setMapScreenOpen(false);
    setMapSearchFocused(false);
    setSearchFocused(false);
    setViewMode('list');
  }, []);

  const applyMapAreaSearch = useCallback((area: { lat: number; lng: number; radiusKm: number }) => {
    setMapAreaSearch(area);
    setSearchedPlace(null);
    setMapBoundsFilter(null);
    closeMapScreen();
  }, [closeMapScreen]);

  const handleSaveSearch = useCallback(async () => {
    if (!isLoggedIn) {
      Alert.alert('Sign In Required', 'Please sign in to save searches.');
      return;
    }
    const label = saveName.trim() || buildAutoLabel();
    await saveSearch({ label, query, filters: { location: filters.cities.join(', '), minPrice: filters.minPrice, maxPrice: filters.maxPrice } });
    setSaveModalOpen(false);
    setSaveName('');
    Alert.alert('Search Saved', `"${label}" has been saved to your profile.`);
  }, [saveName, query, filters, isLoggedIn]);

  function buildAutoLabel(): string {
    const parts: string[] = [];
    if (filters.propertyTypes.length > 0) parts.push(filters.propertyTypes.join('/'));
    if (filters.cities.length > 0) parts.push(filters.cities.join(' & '));
    if (query.trim()) parts.push(query.trim());
    return parts.join(' · ') || 'My Search';
  }

  const toggleType = (t: string) => {
    setFilters((prev) => {
      const types = prev.propertyTypes.includes(t) ? prev.propertyTypes.filter((x) => x !== t) : [...prev.propertyTypes, t];
      return { ...prev, propertyTypes: types };
    });
  };
  const selectedExploreMode = filters.purpose === 'Rent'
    ? 'Rent'
    : filters.propertyTypes.includes('Plot')
      ? 'Plots'
      : filters.propertyTypes.includes('Commercial')
        ? 'Commercial'
        : filters.propertyTypes.length === 0 ? 'Buy' : '';

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <View style={[ex.screen, { backgroundColor: colors.marketplaceCanvas }]}>
      {/* ── Search and filter tools ── */}
      <View style={[ex.stickyHeader, { paddingTop: topInset + 10, backgroundColor: colors.marketplaceCanvas, borderBottomColor: colors.marketplaceBorder }]}>
        <View style={ex.exploreHeading}>
          <View style={ex.exploreHeadingCopy}>
            <Text style={[ex.exploreTitle, { color: colors.marketplaceNavy }]}>Explore</Text>
            <Text style={[ex.exploreSubtitle, { color: colors.marketplaceMuted }]}>Search live properties across Pakistan</Text>
          </View>
        </View>
        {/* Buy, rent, plot, and commercial filters */}
        <View style={[ex.purposeRow, { backgroundColor: 'transparent', borderColor: 'transparent' }]}>
          {(['Buy', 'Rent', 'Plots', 'Commercial'] as const).map((mode) => {
            const selected = selectedExploreMode === mode;
            return (
            <Pressable
              key={mode}
               accessibilityRole="button"
              accessibilityState={{ selected }}
               accessibilityLabel={`Browse ${mode.toLowerCase()} properties`}
               testID={`explore-mode-${mode.toLowerCase()}`}
              onPress={() => {
                setCurrentPage(1);
                setFilters((prev) => ({
                  ...prev,
                  purpose: mode === 'Rent' ? 'Rent' : 'Buy',
                  propertyTypes: mode === 'Plots' ? ['Plot'] : mode === 'Commercial' ? ['Commercial'] : [],
                }));
              }}
              style={({ pressed }) => [
                ex.purposeTab,
                {
                  backgroundColor: selected ? colors.marketplaceBlue : 'transparent',
                  borderColor: 'transparent',
                  opacity: pressed ? 0.74 : 1,
                },
              ]}
            >
               <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[ex.purposeTabText, { color: selected ? colors.marketplaceSurface : colors.marketplaceMuted, fontWeight: selected ? '600' : '400' }]}>{mode}</Text>
            </Pressable>
          );})}
        </View>

        {geoLoading && (
          <NavyGradientSurface style={[ex.geoStatus, { backgroundColor: colors.actionGlassSoft, borderColor: colors.actionGlow + '55' }]}>
            <ActivityIndicator size="small" color={colors.action} />
            <Text style={[ex.geoStatusText, { color: colors.action }]}>Updating live listings…</Text>
          </NavyGradientSurface>
        )}

        {/* Search row */}
        <View style={ex.searchRow}>
          <View style={[ex.searchBar, { backgroundColor: colors.marketplaceInput, borderColor: searchFocused ? colors.marketplaceBlue : colors.marketplaceBorder }]}>
            <Feather name="search" size={17} color={colors.marketplaceBlue} style={ex.searchIcon} />
            <TextInput
              ref={searchRef}
              value={query}
              onChangeText={setQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 250)}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
              placeholder="City, area or project..."
              placeholderTextColor={colors.marketplaceMuted}
              style={[ex.searchInput, { color: colors.foreground }]}
            />
            {query.length > 0 && (
              <Pressable onPress={() => { setQuery(''); setSearchedPlace(null); setMapAreaSearch(null); setPlaceSuggestions([]); }} hitSlop={8} style={glassControlStyle(colors, 'secondary')}>
                <Feather name="x-circle" size={16} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>

          {/* Filter button */}
            <Pressable onPress={() => openFilterSheet()} style={({ pressed }) => [ex.filterBtn, { backgroundColor: colors.marketplaceBlue, borderColor: colors.marketplaceBlue, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 }]} accessibilityRole="button" accessibilityLabel="Open all property filters" testID="explore-filter-open">
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surfaceRaised + '18' }]} />
              <Feather name="sliders" size={17} color={colors.marketplaceSurface} />
            {hasActiveFilters && <NavyGradientSurface style={[ex.filterDot, { backgroundColor: colors.gold }]}><Text style={[ex.filterDotText, { color: '#001F3F' }]}>{activeFilterCount}</Text></NavyGradientSurface>}
              {!hasActiveFilters && <View style={[ex.filterStatusDot, { backgroundColor: colors.marketplaceGold, borderColor: colors.marketplaceSurface }]} />}
          </Pressable>

        </View>

        {/* Pakistan location autocomplete */}
        {searchFocused && query.trim().length >= 2 && (placeSuggestionsLoading || placeSuggestions.length > 0) && (
          <PopupGlassSurface colors={colors} style={ex.recentDropdown} radius={14}>
            <View style={ex.recentHeader}>
              <Text style={[ex.recentLabel, { color: colors.mutedForeground }]}>Locations in Pakistan</Text>
            </View>
            {placeSuggestionsLoading ? (
              <View style={ex.recentItem}>
                <Feather name="loader" size={13} color={colors.action} />
                <Text style={[ex.recentItemText, { color: colors.mutedForeground }]}>Finding locations…</Text>
              </View>
            ) : placeSuggestions.map((suggestion) => (
              <Pressable
                key={suggestion.placeId}
                style={[ex.recentItem, popupOptionStyle(colors)]}
                onPress={() => handlePlaceSuggestion(suggestion)}
              >
                <Feather name="map-pin" size={13} color={colors.action} />
                <View style={{ flex: 1 }}>
                  <Text style={[ex.recentItemText, { color: colors.foreground }]}>{suggestion.mainText}</Text>
                  {suggestion.secondaryText ? (
                    <Text style={[ex.recentLabel, { color: colors.mutedForeground, marginTop: 2 }]} numberOfLines={1}>
                      {suggestion.secondaryText}
                    </Text>
                  ) : null}
                </View>
                <Feather name="arrow-up-left" size={13} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </PopupGlassSurface>
        )}

        {/* Recent + Saved searches dropdown */}
        {searchFocused && !query && (
          <PopupGlassSurface colors={colors} style={ex.recentDropdown} radius={14}>
            {recentSearches.length > 0 && (
              <>
                <View style={ex.recentHeader}>
                  <Text style={[ex.recentLabel, { color: colors.mutedForeground }]}>Recent Searches</Text>
                  <Pressable onPress={() => clearRecentSearches().then(() => setRecentSearches([]))} style={glassControlStyle(colors, 'secondary')}>
                    <Text style={[ex.recentClear, { color: colors.action }]}>Clear</Text>
                  </Pressable>
                </View>
                {recentSearches.slice(0, 4).map((s) => (
                  <Pressable key={s} style={[ex.recentItem, popupOptionStyle(colors)]} onPress={() => { setQuery(s); setSearchFocused(false); }}>
                    <Feather name="clock" size={13} color={colors.mutedForeground} />
                    <Text style={[ex.recentItemText, { color: colors.foreground }]}>{s}</Text>
                    <NavyGradientPressable onPress={() => removeRecentSearch(s).then(() => getRecentSearches().then(setRecentSearches))} hitSlop={8} style={glassControlStyle(colors, 'destructive')}>
                      <Feather name="x" size={13} color={colors.mutedForeground} />
                    </NavyGradientPressable>
                  </Pressable>
                ))}
              </>
            )}
            {savedSearchLabels.length > 0 && (
              <>
                <View style={[ex.recentHeader, { marginTop: recentSearches.length > 0 ? 6 : 0, borderTopWidth: recentSearches.length > 0 ? 1 : 0, borderTopColor: colors.border, paddingTop: recentSearches.length > 0 ? 10 : 0 }]}>
                  <Text style={[ex.recentLabel, { color: colors.mutedForeground }]}>Saved Searches</Text>
                </View>
                {savedSearchLabels.map((label) => (
                  <Pressable key={label} style={[ex.recentItem, popupOptionStyle(colors)]} onPress={() => { setQuery(label); setSearchFocused(false); }}>
                    <Feather name="bookmark" size={13} color={colors.primary} />
                    <Text style={[ex.recentItemText, { color: colors.foreground }]}>{label}</Text>
                    <Feather name="arrow-up-left" size={13} color={colors.mutedForeground} />
                  </Pressable>
                ))}
              </>
            )}
            <Pressable
              onPress={() => setSaveModalOpen(true)}
              style={[ex.recentItem, popupOptionStyle(colors)]}
              accessibilityRole="button"
              accessibilityLabel="Save this search"
              testID="explore-save-search"
            >
              <Feather name="bookmark" size={13} color={colors.action} />
              <Text style={[ex.recentItemText, { color: colors.foreground }]}>Save this search</Text>
              <Feather name="chevron-right" size={13} color={colors.mutedForeground} />
            </Pressable>
          </PopupGlassSurface>
        )}

        {/* Active filter chips */}
        {activeChips.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews contentContainerStyle={ex.chipRow}>
            {activeChips.map((chip) => (
              <NavyGradientPressable key={chip.key} onPress={() => removeChip(chip.key)} style={[ex.chip, glassControlStyle(colors, 'utility')]}>
                <Text style={[ex.chipText, { color: colors.marketplaceGold }]}>{chip.label}</Text>
                <Feather name="x" size={11} color={colors.marketplaceGold} />
              </NavyGradientPressable>
            ))}
            <Pressable onPress={resetAllFilters} style={[ex.clearAll, glassControlStyle(colors, 'secondary')]}>
              <Text style={[ex.clearAllText, { color: colors.mutedForeground }]}>Clear All</Text>
            </Pressable>
          </ScrollView>
        )}
      </View>

      {/* ── Scrollable body ── */}
      <FlatList
        ref={flatListRef}
        data={isProjectsMode ? [] : (viewMode === 'list' ? visibleProperties : [])}
        keyExtractor={(p, index) => `${p.id}-${index}`}
        showsVerticalScrollIndicator={false}
        scrollEnabled={viewMode !== 'map'}
        onScroll={tabBarScrollHandler}
        scrollEventThrottle={16}
        refreshControl={Platform.OS === 'web' || Platform.OS === 'android' ? undefined : (
          <BrandedRefreshControl refreshing={refreshing} onRefresh={() => { void refreshExplore(); }} />
        )}
        contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: tabBarHeight + 12, paddingTop: 9 }}
        ListHeaderComponent={
          <>
            {isProjectsMode && (
              <Pressable
                onPress={() => { setIsProjectsMode(false); setCurrentPage(1); }}
                style={[ex.quickChip, ex.returnToProperties, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}
                accessibilityRole="button"
                accessibilityLabel="Return to property listings"
                testID="explore-return-to-properties"
              >
                <Feather name="arrow-left" size={12} color={colors.marketplaceNavy} />
                <Text style={[ex.quickChipText, { color: colors.marketplaceNavy }]}>Property listings</Text>
              </Pressable>
            )}
            {!isProjectsMode && viewMode === 'list' && (
              <>
                <View style={[ex.previewMapShadow, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]}>
                  <View style={[ex.previewMapWrap, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                  <ExploreMapView
                    compactPreview
                    properties={filteredProperties.map((p: any) => ({
                      ...p,
                      distance: p._distLabel,
                      image: typeof p.image === 'string' ? p.image : undefined,
                    }))}
                    count={filteredProperties.length}
                    colors={colors}
                    onSelect={(id) => router.push(`/property/${id}` as any)}
                    centerLat={searchedPlace?.lat ?? registeredCityMapCenter?.latitude}
                    centerLng={searchedPlace?.lng ?? registeredCityMapCenter?.longitude}
                  />
                  <View pointerEvents="none" style={[ex.mapCountPill, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }]}>
                    <Feather name="map-pin" size={11} color={colors.marketplaceNavy} />
                    <Text style={[ex.mapCountText, { color: colors.marketplaceNavy }]}>
                      {filteredProperties.filter((property) => property.verified === true && Boolean(property.lat && property.lng)).length} verified nearby
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => { setViewMode('map'); openMapScreen(); }}
                    style={({ pressed }) => [ex.openFullMap, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.78 : 1 }]}
                    accessibilityRole="button"
                    accessibilityLabel="Open full map"
                    testID="explore-open-full-map"
                  >
                    <Feather name="navigation" size={11} color={colors.marketplaceNavy} />
                    <Text style={[ex.openFullMapText, { color: colors.marketplaceNavy }]}>Open full map</Text>
                  </Pressable>
                  </View>
                </View>

                <View style={ex.sectionHeadingRow}>
                  <View style={[ex.sectionAccent, { backgroundColor: colors.marketplaceGold }]} />
                  <Text style={[ex.sectionHeading, { color: colors.marketplaceNavy }]}>Browse by type</Text>
                </View>
                <View style={ex.typeGrid}>
                  {EXPLORE_TYPES.map((item) => {
                    const selected = Boolean(item.type && filters.propertyTypes.includes(item.type));
                    const highlighted = selected || (item.type === 'House' && !filters.propertyTypes.length && filters.purpose === 'Buy');
                    return (
                      <Pressable
                        key={item.label}
                        onPress={() => {
                          if (!item.type) {
                            openFilterSheet('type');
                            return;
                          }
                          setCurrentPage(1);
                          setFilters((previous) => ({
                            ...previous,
                            propertyTypes: previous.propertyTypes.includes(item.type)
                              ? previous.propertyTypes.filter((type) => type !== item.type)
                              : [...previous.propertyTypes, item.type],
                          }));
                        }}
                        style={({ pressed }) => [
                          ex.typeTile,
                          { backgroundColor: highlighted ? colors.marketplaceBlue : colors.marketplaceSurface, borderColor: highlighted ? colors.marketplaceBlue : colors.marketplaceBorder, shadowColor: colors.marketplaceNavy, shadowOpacity: highlighted ? 0.15 : 0.07, opacity: pressed ? 0.78 : 1 },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={item.type ? `Filter by ${item.label}` : 'Open more property filters'}
                        testID={`explore-type-${item.label.toLowerCase().replaceAll(' ', '-')}`}
                      >
                        <View style={[ex.typeIconWrap, { backgroundColor: highlighted ? colors.marketplaceBlue : 'transparent' }]}>
                          <Feather name={item.icon as any} size={16} color={highlighted ? colors.marketplaceSurface : colors.marketplaceNavy} />
                        </View>
                        <Text numberOfLines={1} style={[ex.typeTileText, { color: highlighted ? colors.marketplaceSurface : colors.marketplaceNavy }]}>{item.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ex.quickFilters}>
                  <Pressable
                    onPress={resetAllFilters}
                    style={[ex.quickChip, { backgroundColor: !hasActiveFilters ? colors.marketplaceNavy : colors.marketplaceSurface, borderColor: !hasActiveFilters ? colors.marketplaceNavy : colors.marketplaceBorder }]}
                    accessibilityRole="button" accessibilityLabel="Clear filters" testID="explore-quick-all"
                  >
                    <Text style={[ex.quickChipText, { color: !hasActiveFilters ? colors.marketplaceSurface : colors.marketplaceNavy }]}>All</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setFilters((previous) => ({ ...previous, verifiedOnly: !previous.verifiedOnly }))}
                    style={[ex.quickChip, { backgroundColor: filters.verifiedOnly ? colors.marketplaceGold : `${colors.marketplaceGold}55`, borderColor: colors.marketplaceGold }]}
                    accessibilityRole="button" accessibilityState={{ selected: filters.verifiedOnly }} accessibilityLabel="Filter verified listings" testID="explore-quick-verified"
                  >
                    <Feather name="shield" size={12} color={colors.marketplaceGoldForeground} />
                    <Text style={[ex.quickChipText, { color: colors.marketplaceGoldForeground }]}>Verified</Text>
                  </Pressable>
                  {[
                    { label: 'Price', section: 'price', icon: 'tag' },
                    { label: 'Beds', section: 'beds', icon: 'home' },
                    { label: 'Area size', section: 'size', icon: 'maximize-2' },
                  ].map((chip) => (
                    <Pressable
                      key={chip.label}
                      onPress={() => openFilterSheet(chip.section)}
                      style={[ex.quickChip, { backgroundColor: activeFilterSections.has(chip.section) ? colors.marketplaceLightBlue : colors.marketplaceSurface, borderColor: activeFilterSections.has(chip.section) ? colors.marketplaceBlue : colors.marketplaceBorder }]}
                      accessibilityRole="button" accessibilityLabel={`Filter by ${chip.label}`} testID={`explore-quick-${chip.label.toLowerCase()}`}
                    >
                      <Feather name={chip.icon as any} size={12} color={colors.marketplaceNavy} />
                      <Text style={[ex.quickChipText, { color: colors.marketplaceNavy }]}>{chip.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    onPress={() => setFilters((previous) => ({ ...previous, videoOnly: !previous.videoOnly }))}
                    style={[ex.quickChip, { backgroundColor: filters.videoOnly ? colors.marketplaceLightBlue : colors.marketplaceSurface, borderColor: filters.videoOnly ? colors.marketplaceBlue : colors.marketplaceBorder }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filters.videoOnly }}
                    accessibilityLabel="Filter listings with video tours"
                    testID="explore-quick-video-tour"
                  >
                    <Feather name="video" size={12} color={colors.marketplaceNavy} />
                    <Text style={[ex.quickChipText, { color: colors.marketplaceNavy }]}>Video tour</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setFilters((previous) => ({ ...previous, listingAge: previous.listingAge === 1 ? 0 : 1 }))}
                    style={[ex.quickChip, { backgroundColor: filters.listingAge === 1 ? colors.marketplaceLightBlue : colors.marketplaceSurface, borderColor: filters.listingAge === 1 ? colors.marketplaceBlue : colors.marketplaceBorder }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filters.listingAge === 1 }}
                    accessibilityLabel="Filter listings added today"
                    testID="explore-quick-new-today"
                  >
                    <Feather name="clock" size={12} color={colors.marketplaceNavy} />
                    <Text style={[ex.quickChipText, { color: colors.marketplaceNavy }]}>New today</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => { setIsProjectsMode((current) => !current); setCurrentPage(1); flatListRef.current?.scrollToOffset({ offset: 0, animated: false }); }}
                    style={[ex.quickChip, { backgroundColor: isProjectsMode ? colors.marketplaceNavy : colors.marketplaceSurface, borderColor: isProjectsMode ? colors.marketplaceNavy : colors.marketplaceBorder }]}
                    accessibilityRole="button" accessibilityState={{ selected: isProjectsMode }} accessibilityLabel="Browse developer projects" testID="explore-projects-mode"
                  >
                    <Feather name="layers" size={12} color={isProjectsMode ? colors.marketplaceSurface : colors.marketplaceNavy} />
                    <Text style={[ex.quickChipText, { color: isProjectsMode ? colors.marketplaceSurface : colors.marketplaceNavy }]}>Projects</Text>
                  </Pressable>
                </ScrollView>
              </>
            )}
            {/* Result count and sort */}
            {!isProjectsMode && (
              <View style={ex.resultBar}>
                <Text style={[ex.resultCount, { color: colors.foreground }]}>
                  {viewMode === 'list' ? `${filteredProperties.length.toLocaleString()} properties` : `${filteredProperties.length.toLocaleString()} on map`}
                </Text>
                  <View style={ex.resultBarRight}>
                  <Pressable onPress={() => openFilterSheet('sort')} style={[ex.sortBtn, glassControlStyle(colors, 'secondary'), { borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }]}>
                    <Feather name="chevrons-down" size={13} color={colors.mutedForeground} />
                    <Text style={[ex.sortBtnText, { color: colors.mutedForeground }]}>
                      Sort: {SORT_OPTIONS.find((s) => s.value === filters.sortBy)?.label ?? 'Newest'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Map view */}
            {!isProjectsMode && viewMode === 'map' && !mapScreenOpen && (
              <ExploreMapView
                properties={filteredProperties.map((p: any) => ({
                  ...p,
                  distance: p._distLabel,
                  image: typeof p.image === 'string' ? p.image : undefined,
                }))}
                count={filteredProperties.length}
                colors={colors}
                onSelect={(id) => router.push(`/property/${id}` as any)}
                centerLat={searchedPlace?.lat ?? registeredCityMapCenter?.latitude}
                centerLng={searchedPlace?.lng ?? registeredCityMapCenter?.longitude}
              />
            )}

            {/* Projects mode */}
            {isProjectsMode && (
              <ProjectsList
                staticProjects={filterDeletedDemoProjects(staticProjects, deletedDemoProjectIds)}
                devProjects={devProjects}
                loading={devProjectsLoading}
                loadError={devProjectsLoadError}
                onRetry={() => setProjectRetryKey((key) => key + 1)}
                router={router}
                colors={colors}
              />
            )}

            {/* Recently Viewed */}
            {!isProjectsMode && viewMode === 'list' && recentlyViewed.length > 0 && !hasActiveFilters && !query && (
              <RecentlyViewedRow items={recentlyViewed} colors={colors} router={router} />
            )}
          </>
        }
        removeClippedSubviews
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        updateCellsBatchingPeriod={30}
        renderItem={({ item: p }) => (
          <PropertyCard
            property={p}
            compact
            exploreCompact
            imageTapAction="details"
            showGalleryArrows={false}
            showImageCounter={false}
          />
        )}
        ListFooterComponent={
          !isProjectsMode && viewMode === 'list' ? (
            <View>
              {filteredProperties.length > EXPLORE_PAGE_SIZE ? (
                <ExplorePagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  loading={remoteLoadingMore}
                  colors={colors}
                  onPageChange={handlePageChange}
                />
              ) : remoteLoadingMore ? (
                <View style={{ paddingVertical: 18 }}>
                  <ActivityIndicator size="small" color={colors.action} />
                </View>
              ) : null}
              <View style={ex.trendingSection}>
              <View style={ex.sectionHeadingRow}>
                <View style={[ex.sectionAccent, { backgroundColor: colors.marketplaceGold }]} />
                <Text style={[ex.sectionHeading, { color: colors.marketplaceNavy }]}>Trending searches</Text>
              </View>
              <View style={ex.trendingChips}>
                {TRENDING_SEARCHES.map((term) => (
                  <Pressable
                    key={term}
                    onPress={() => { setQuery(term); setCurrentPage(1); flatListRef.current?.scrollToOffset({ offset: 0, animated: true }); }}
                    style={({ pressed }) => [ex.trendingChip, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, opacity: pressed ? 0.75 : 1 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Search ${term}`}
                    testID={`explore-trending-${term.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`}
                  >
                    <Text style={[ex.trendingText, { color: colors.marketplaceNavy }]}>{term}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !isProjectsMode && viewMode === 'list' ? (
            propertyFeedState === 'loading' ? (
              <View style={{ alignItems: 'center', paddingVertical: 32, gap: 10 }}>
                <ActivityIndicator size="small" color={colors.action} />
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Loading properties…</Text>
              </View>
            ) : propertyFeedState === 'error' ? (
              <View style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
                <Text style={{ color: colors.foreground, fontSize: 15, fontWeight: '600' }}>Properties could not be loaded</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' }}>
                  Check your connection and try again.
                </Text>
                <NavyGradientPressable
                  testID="explore-properties-retry"
                  accessibilityRole="button"
                  onPress={() => { void refreshExplore(); }}
                  style={[{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 }, glassControlStyle(colors, 'gold')]}
                >
                  <Text style={{ color: colors.primaryActionForeground, fontSize: 13, fontWeight: '600' }}>Retry</Text>
                </NavyGradientPressable>
              </View>
            ) : (
              <NoResultsView colors={colors} onAdjust={() => openFilterSheet()} onClear={resetAllFilters} />
            )
            ) : undefined
        }
      />

      {/* ── Full-screen map search ── */}
      <Modal visible={mapScreenOpen} animationType="slide" onRequestClose={closeMapScreen}>
        <View style={[ex.mapScreen, { backgroundColor: colors.background }]}>
          <View style={[ex.mapScreenHeader, { paddingTop: topInset + 7, backgroundColor: colors.marketplaceSurface ?? colors.card, borderBottomColor: colors.marketplaceBorder ?? colors.border }]}>
            <Pressable
              onPress={closeMapScreen}
              style={[ex.mapScreenBack, { backgroundColor: colors.marketplaceSurface ?? colors.card, borderColor: colors.marketplaceBorder ?? colors.border }]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back to filters"
            >
              <Feather name="chevron-left" size={18} color={colors.marketplaceNavy ?? colors.foreground} />
              <Text style={[ex.mapScreenBackText, { color: colors.marketplaceNavy ?? colors.foreground }]}>Filters</Text>
            </Pressable>
            <View style={ex.mapScreenHeading}>
              <Text style={[ex.mapScreenTitle, { color: colors.marketplaceNavy ?? colors.foreground }]}>Map Search</Text>
              <Text style={[ex.mapScreenSubtitle, { color: colors.marketplaceMuted ?? colors.mutedForeground }]}>Find properties around you</Text>
            </View>
            <View style={ex.mapScreenHeaderSide} />
          </View>

          <View style={ex.mapStage}>
            <ExploreMapView
              key={`map-search-${mapScreenSession}`}
              fullScreen
              initialRadiusKm={mapAreaSearch?.radiusKm ?? searchedPlace?.radiusKm}
              properties={filteredProperties.map((p: any) => ({
                ...p,
                distance: p._distLabel,
                image: typeof p.image === 'string' ? p.image : undefined,
              }))}
              count={filteredProperties.length}
              colors={colors}
              onSelect={(id) => {
                closeMapScreen();
                router.push(`/property/${id}` as any);
              }}
              centerLat={mapAreaSearch?.lat ?? searchedPlace?.lat ?? registeredCityMapCenter?.latitude}
              centerLng={mapAreaSearch?.lng ?? searchedPlace?.lng ?? registeredCityMapCenter?.longitude}
              onApplyArea={applyMapAreaSearch}
            />

            <View style={ex.mapSearchOverlay}>
              <View style={[ex.mapSearchBar, {
                backgroundColor: colors.marketplaceSurface ?? colors.mapGlass,
                borderColor: mapSearchFocused ? (colors.marketplaceBlue ?? colors.action) : (colors.marketplaceBorder ?? colors.mapGlassBorder),
                borderWidth: mapSearchFocused ? 1.5 : 1,
              }, Platform.OS === 'web' && {
                backdropFilter: 'blur(14px)',
                WebkitBackdropFilter: 'blur(14px)',
              } as any]}>
                <View style={ex.mapSearchIconWrap}>
              <Feather name="search" size={17} color={colors.marketplaceNavy ?? colors.mutedForeground} />
                </View>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onFocus={() => {
                    setMapSearchFocused(true);
                    setSearchFocused(true);
                  }}
                  onBlur={() => setTimeout(() => setMapSearchFocused(false), 250)}
                  onSubmitEditing={handleSearchSubmit}
                  returnKeyType="search"
                  placeholder="Search a city, area or society"
                  placeholderTextColor={colors.mutedForeground}
                  style={[ex.mapSearchInput, { color: colors.foreground }]}
                />
                {query.length > 0 && (
                  <Pressable
                    onPress={() => {
                      setQuery('');
                      setSearchedPlace(null);
                      setMapAreaSearch(null);
                      setPlaceSuggestions([]);
                    }}
                    hitSlop={10}
                    style={ex.mapSearchClear}
                    accessibilityRole="button"
                    accessibilityLabel="Clear place search"
                  >
                    <Feather name="x-circle" size={17} color={colors.mutedForeground} />
                  </Pressable>
                )}
                <NavyGradientPressable
                  onPress={() => openFilterSheet()}
                  hitSlop={8}
                  style={[ex.mapFilterButton, { backgroundColor: colors.marketplaceNavy ?? colors.action }]}
                  accessibilityRole="button"
                  accessibilityLabel="Open property filters"
                  testID="map-search-open-filters"
                >
                  <Feather name="sliders" size={16} color={colors.marketplaceSurface ?? colors.primaryActionForeground} />
                </NavyGradientPressable>
              </View>

              {mapSearchFocused && query.trim().length >= 2 && (placeSuggestionsLoading || placeSuggestions.length > 0) && (
                <View style={[ex.mapSuggestions, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={ex.mapSuggestionsHeader}>
                    <Text style={[ex.mapSuggestionsLabel, { color: colors.mutedForeground }]}>
                      SUGGESTED PLACES
                    </Text>
                    <Feather name="map-pin" size={13} color={colors.mutedForeground} />
                  </View>
                  {placeSuggestionsLoading ? (
                    <View style={ex.mapSuggestionRow}>
                      <NavyGradientSurface style={[ex.mapSuggestionIcon, { backgroundColor: colors.selectionBackground }]}>
                        <ActivityIndicator size="small" color={colors.action} />
                      </NavyGradientSurface>
                      <Text style={[ex.mapSuggestionText, { color: colors.mutedForeground }]}>Finding locations…</Text>
                    </View>
                  ) : placeSuggestions.map((suggestion) => (
                    <Pressable
                      key={suggestion.placeId}
                      style={[ex.mapSuggestionRow, glassControlStyle(colors, 'secondary')]}
                      onPress={() => {
                        setMapSearchFocused(false);
                        handlePlaceSuggestion(suggestion);
                      }}
                    >
                      <NavyGradientSurface style={[ex.mapSuggestionIcon, { backgroundColor: colors.selectionBackground }]}>
                        <Feather name="map-pin" size={14} color={colors.action} />
                      </NavyGradientSurface>
                      <View style={{ flex: 1 }}>
                        <Text style={[ex.mapSuggestionText, { color: colors.foreground }]}>{suggestion.mainText}</Text>
                        {!!suggestion.secondaryText && (
                          <Text style={[ex.mapSuggestionSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                            {suggestion.secondaryText}
                          </Text>
                        )}
                      </View>
                      <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          <View style={[ex.mapActions, { backgroundColor: colors.marketplaceSurface ?? colors.card, borderTopColor: colors.marketplaceBorder ?? colors.border, paddingBottom: Math.max(insets.bottom, 14) }]}>
            <Pressable
              onPress={closeMapScreen}
              style={[ex.mapActionBack, {
                backgroundColor: colors.marketplaceSurface ?? colors.card,
                borderColor: colors.marketplaceBorder ?? colors.border,
              }]}
              accessibilityRole="button"
            >
              <Text style={[ex.mapActionBackText, { color: colors.marketplaceNavy ?? colors.foreground }]}>Back</Text>
            </Pressable>
            <NavyGradientPressable
              onPress={closeMapScreen}
              gradientDirection="horizontal"
              style={[ex.mapActionDone, { backgroundColor: colors.marketplaceNavy ?? colors.action }]}
              accessibilityRole="button"
            >
              <Text style={[ex.mapActionDoneText, { color: colors.primaryActionForeground }]}>Done</Text>
            </NavyGradientPressable>
          </View>
        </View>
      </Modal>

      {/* ── Filter bottom sheet ── */}
      <FilterSheet
        open={filterSheetOpen}
        draft={draftFilters}
        onChange={setDraftFilters}
        onClose={() => setFilterSheetOpen(false)}
        onApply={applyFilters}
        onReset={() => setDraftFilters({ ...emptyFilters })}
        draftResultCount={draftResultCount}
        colors={colors}
        openSection={openSection}
        isResidential={isResidentialDraft}
        isPlot={isPlotDraft}
        isCommercial={isCommercialDraft}
        isAgri={isAgriDraft}
        insets={insets}
      />

      {/* ── Save Search modal ── */}
      <Modal visible={saveModalOpen} transparent animationType="none" onRequestClose={() => setSaveModalOpen(false)}>
        <View style={[ex.modalBackdrop, { backgroundColor: popupScrimColor(colors) }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSaveModalOpen(false)} />
          <PopupGlassSurface colors={colors} style={ex.saveModal} radius={20}>
            <Text style={[ex.saveModalTitle, { color: colors.foreground }]}>Save Search</Text>
            <Text style={[ex.saveModalSub, { color: colors.mutedForeground }]}>Name this search to find it later in your profile.</Text>
            <View style={[ex.saveModalInput, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}>
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 253, 247, 0.122)' }]} />
              <TextInput
                value={saveName}
                onChangeText={setSaveName}
                placeholder={buildAutoLabel()}
                placeholderTextColor={colors.mutedForeground}
                style={[ex.saveModalInputText, { color: colors.foreground }]}
                returnKeyType="done"
              />
            </View>
            <View style={ex.saveModalBtns}>
              <Pressable onPress={() => setSaveModalOpen(false)} style={[ex.saveModalCancel, glassControlStyle(colors, 'secondary')]}>
                <Text style={[ex.saveModalCancelText, { color: colors.mutedForeground }]}>Cancel</Text>
              </Pressable>
              <NavyGradientPressable onPress={handleSaveSearch} style={[ex.saveModalConfirm, glassControlStyle(colors, 'gold')]}>
                <Feather name="bookmark" size={14} color={colors.primaryActionForeground} />
                <Text style={[ex.saveModalConfirmText, { color: colors.primaryActionForeground }]}>Save</Text>
              </NavyGradientPressable>
            </View>
          </PopupGlassSurface>
        </View>
      </Modal>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Filter Sheet
// ══════════════════════════════════════════════════════════════════════════════

function FilterSheet({ open, draft, onChange, onClose, onApply, onReset, draftResultCount, colors, openSection, isResidential, isPlot, isCommercial, isAgri, insets }: {
  open: boolean; draft: FilterState; onChange: (f: FilterState) => void; onClose: () => void;
  onApply: () => void; onReset: () => void; draftResultCount: number; colors: any;
  openSection: string | null; isResidential: boolean; isPlot: boolean; isCommercial: boolean; isAgri: boolean;
  insets: { bottom: number };
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (open && openSection) setExpanded((prev) => ({ ...prev, [openSection]: true }));
  }, [open, openSection]);

  const set = (partial: Partial<FilterState>) => onChange({ ...draft, ...partial });
  const toggle = (key: string) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleArr = <K extends keyof FilterState>(key: K, item: string) => {
    const arr = draft[key] as string[];
    onChange({ ...draft, [key]: arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item] } as any);
  };

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[fs.root, { backgroundColor: popupScrimColor(colors) }]}>
        <Pressable style={fs.backdrop} onPress={onClose} />
        <PopupGlassSurface
          colors={colors}
          style={[fs.sheet, { paddingBottom: Math.max(insets.bottom + 10, 24) }]}
          radius={28}
        >
          <View style={[fs.handle, { backgroundColor: colors.marketplaceBorder }]} />
          {/* Header */}
          <View style={fs.header}>
            <View style={fs.headerMain}>
              <NavyGradientSurface
                style={[
                  fs.headerIcon,
                  {
                    backgroundColor: colors.authActionStart,
                    shadowColor: colors.marketplaceNavy,
                  },
                ]}
              >
                <Feather name="sliders" size={18} color={colors.marketplaceSurface} />
              </NavyGradientSurface>
              <View style={fs.headerCopy}>
                <Text style={[fs.eyebrow, { color: colors.marketplaceBlue }]}>ADVANCED FILTERS</Text>
                <Text style={[fs.title, { color: colors.marketplaceNavy }]}>Refine your search</Text>
                <Text style={[fs.subtitle, { color: colors.marketplaceMuted }]}>
                  {draftResultCount} matching {draftResultCount === 1 ? 'property' : 'properties'}
                </Text>
              </View>
            </View>
            <View style={fs.headerActions}>
              <Pressable
                onPress={onReset}
                accessibilityRole="button"
                accessibilityLabel="Reset all filters"
                testID="explore-filter-reset"
                hitSlop={8}
                style={fs.resetButton}
              >
                <Feather name="rotate-ccw" size={13} color={colors.marketplaceBlue} />
                <Text style={[fs.reset, { color: colors.marketplaceBlue }]}>Reset all</Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close filters"
                testID="explore-filter-close"
                hitSlop={8}
                style={fs.closeButton}
              >
                <Feather name="x" size={20} color={colors.marketplaceNavy} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 14 }}
          >

            {/* ── Purpose ── */}
            <Section label="Purpose" icon="refresh-cw" expanded={expanded.purpose} onToggle={() => toggle('purpose')}>
              <PillRow options={['Buy', 'Rent']} selected={draft.purpose}
                onSelect={(v) => set({ purpose: v as 'Buy' | 'Rent' })} colors={colors} />
            </Section>

            {/* ── Property Type ── */}
            <Section label="Property Type" icon="home" expanded={expanded.type ?? true} onToggle={() => toggle('type')}>
              <View style={fs.typeGrid}>
                {ALL_PROPERTY_TYPES.map((t) => {
                  const sel = draft.propertyTypes.includes(t);
                  return (
                    <Pressable key={t} onPress={() => {
                      const next = sel ? draft.propertyTypes.filter((x) => x !== t) : [...draft.propertyTypes, t];
                      set({ propertyTypes: next });
                    }} style={[fs.typeChip, popupOptionStyle(colors, sel)]}>
                      <Text style={[fs.typeChipText, { color: sel ? colors.marketplaceBlue : colors.foreground, fontWeight: sel ? '600' : '400' }]}>{t}</Text>
                      {sel && <Feather name="check" size={11} color={colors.marketplaceGold} />}
                    </Pressable>
                  );
                })}
              </View>
            </Section>

            {/* ── Location ── */}
            <Section label="Location" icon="map-pin" expanded={expanded.location} onToggle={() => toggle('location')}>
              <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Select cities (tap multiple)</Text>
              <View style={fs.cityGrid}>
                {CITIES.map((c) => {
                  const sel = draft.cities.includes(c);
                  return (
                    <Pressable key={c} onPress={() => {
                      const next = sel ? draft.cities.filter((x) => x !== c) : [...draft.cities, c];
                      set({ cities: next });
                    }} style={[fs.cityChip, popupOptionStyle(colors, sel)]}>
                       <Feather name="map-pin" size={11} color={sel ? colors.marketplaceBlue : colors.mutedForeground} />
                       <Text style={[fs.cityChipText, { color: sel ? colors.marketplaceBlue : colors.foreground, fontWeight: sel ? '600' : '400' }]}>{c}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Section>

            {/* ── Price ── */}
            <Section label={draft.purpose === 'Rent' ? 'Monthly Rent' : 'Price'} icon="tag" expanded={expanded.price} onToggle={() => toggle('price')}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
                {(draft.purpose === 'Rent' ? PRICE_PRESETS_RENT : PRICE_PRESETS_SALE).map((p) => {
                  const active = Number(draft.minPrice) === p.min && Number(draft.maxPrice) === p.max;
                  return (
                    <Pressable key={p.label} onPress={() => set({ minPrice: p.min ? String(p.min) : '', maxPrice: p.max ? String(p.max) : '' })}
                       style={[fs.presetChip, popupOptionStyle(colors, active)]}>
                        <Text style={[fs.presetChipText, { color: active ? colors.marketplaceBlue : colors.foreground, fontWeight: active ? '600' : '400' }]}>{p.label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={fs.rangeRow}>
                <RangeInput label="PKR" value={draft.minPrice} placeholder="Min" onChangeText={(v) => set({ minPrice: v })} colors={colors} />
                <Text style={[fs.dash, { color: colors.mutedForeground }]}>–</Text>
                <RangeInput label="PKR" value={draft.maxPrice} placeholder="Max" onChangeText={(v) => set({ maxPrice: v })} colors={colors} />
              </View>
            </Section>

            {/* ── Property Size ── */}
            <Section label="Property Size" icon="maximize-2" expanded={expanded.size} onToggle={() => toggle('size')}>
              <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Unit</Text>
              <PillRow options={AREA_UNITS} selected={draft.areaUnit} onSelect={(v) => set({ areaUnit: v })} colors={colors} />
              <View style={[fs.rangeRow, { marginTop: 10 }]}>
                <RangeInput label="Min" value={draft.minArea} placeholder="e.g. 5" onChangeText={(v) => set({ minArea: v })} colors={colors} />
                <Text style={[fs.dash, { color: colors.mutedForeground }]}>–</Text>
                <RangeInput label="Max" value={draft.maxArea} placeholder="e.g. 20" onChangeText={(v) => set({ maxArea: v })} colors={colors} />
              </View>
            </Section>

            {/* ── Bedrooms & Bathrooms (residential) ── */}
            {(isResidential || draft.propertyTypes.length === 0) && (
              <Section label="Bedrooms & Bathrooms" icon="moon" expanded={expanded.beds} onToggle={() => toggle('beds')}>
                <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Bedrooms</Text>
                <PillRow
                  options={BEDROOM_OPTIONS.map((n) => (n === 0 ? 'Any' : `${n}+`))}
                  selected={draft.minBedrooms === 0 ? 'Any' : `${draft.minBedrooms}+`}
                  onSelect={(v) => set({ minBedrooms: v === 'Any' ? 0 : parseInt(v) })}
                  colors={colors}
                />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Bathrooms</Text>
                <PillRow
                  options={BATHROOM_OPTIONS.map((n) => (n === 0 ? 'Any' : `${n}+`))}
                  selected={draft.minBathrooms === 0 ? 'Any' : `${draft.minBathrooms}+`}
                  onSelect={(v) => set({ minBathrooms: v === 'Any' ? 0 : parseInt(v) })}
                  colors={colors}
                />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Furnishing</Text>
                <PillRow options={FURNISHING_OPTS} selected={draft.furnishing} onSelect={(v) => set({ furnishing: v })} colors={colors} />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Construction Age</Text>
                <PillRow options={CONSTRUCTION_AGE} selected={draft.constructionAge} onSelect={(v) => set({ constructionAge: v })} colors={colors} />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Floors</Text>
                <PillRow options={FLOORS_OPTS} selected={draft.floors} onSelect={(v) => set({ floors: v })} colors={colors} />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Parking Spaces</Text>
                <PillRow
                  options={PARKING_OPTS.map((n) => (n === 0 ? 'Any' : `${n}+`))}
                  selected={draft.minParking === 0 ? 'Any' : `${draft.minParking}+`}
                  onSelect={(v) => set({ minParking: v === 'Any' ? 0 : parseInt(v) })}
                  colors={colors}
                />
              </Section>
            )}

            {/* ── Plot Filters ── */}
            {(isPlot || draft.propertyTypes.includes('Plot') || draft.propertyTypes.length === 0) && (
              <Section label="Plot Features" icon="grid" expanded={expanded.plot} onToggle={() => toggle('plot')}>
                <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Plot Category</Text>
                <PillRow options={['Any', ...PLOT_CATEGORIES]} selected={draft.plotCategory || 'Any'}
                  onSelect={(v) => set({ plotCategory: v === 'Any' ? '' : v })} colors={colors} />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Features</Text>
                <View style={fs.checkGrid}>
                  {PLOT_FEATURES.map((feat) => (
                    <CheckChip key={feat} label={feat} selected={draft.plotFeatures.includes(feat)}
                      onToggle={() => toggleArr('plotFeatures', feat)} colors={colors} />
                  ))}
                </View>
              </Section>
            )}

            {/* ── Commercial Filters ── */}
            {(isCommercial || draft.propertyTypes.some((t) => ['Commercial', 'Office', 'Building', 'Warehouse'].includes(t))) && (
              <Section label="Commercial" icon="briefcase" expanded={expanded.commercial} onToggle={() => toggle('commercial')}>
                <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Commercial Type</Text>
                <PillRow options={['Any', ...COMMERCIAL_TYPES]} selected={draft.commercialType || 'Any'}
                  onSelect={(v) => set({ commercialType: v === 'Any' ? '' : v })} colors={colors} />
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Features</Text>
                <View style={fs.checkGrid}>
                  {COMMERCIAL_FEATURES.map((feat) => (
                    <CheckChip key={feat} label={feat} selected={draft.commercialFeatures.includes(feat)}
                      onToggle={() => toggleArr('commercialFeatures', feat)} colors={colors} />
                  ))}
                </View>
              </Section>
            )}

            {/* ── Agriculture Filters ── */}
            {(isAgri || draft.propertyTypes.includes('Agriculture Land')) && (
              <Section label="Agriculture Land" icon="sun" expanded={expanded.agri} onToggle={() => toggle('agri')}>
                <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Water Source</Text>
                <View style={fs.checkGrid}>
                  {AGRI_WATER.map((w) => (
                    <CheckChip key={w} label={w} selected={draft.agriWater.includes(w)}
                      onToggle={() => toggleArr('agriWater', w)} colors={colors} />
                  ))}
                </View>
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Electricity</Text>
                <View style={fs.checkGrid}>
                  {AGRI_ELECTRICITY.map((e) => (
                    <CheckChip key={e} label={e} selected={draft.agriElectricity.includes(e)}
                      onToggle={() => toggleArr('agriElectricity', e)} colors={colors} />
                  ))}
                </View>
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Road Access</Text>
                <View style={fs.checkGrid}>
                  {AGRI_ROAD.map((r) => (
                    <CheckChip key={r} label={r} selected={draft.agriRoad.includes(r)}
                      onToggle={() => toggleArr('agriRoad', r)} colors={colors} />
                  ))}
                </View>
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Land Features</Text>
                <View style={fs.checkGrid}>
                  {AGRI_LAND_FEATS.map((feat) => (
                    <CheckChip key={feat} label={feat} selected={draft.agriLandFeatures.includes(feat)}
                      onToggle={() => toggleArr('agriLandFeatures', feat)} colors={colors} />
                  ))}
                </View>
                <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Crop Type</Text>
                <View style={fs.checkGrid}>
                  {AGRI_CROPS.map((c) => (
                    <CheckChip key={c} label={c} selected={draft.agriCrop.includes(c)}
                      onToggle={() => toggleArr('agriCrop', c)} colors={colors} />
                  ))}
                </View>
              </Section>
            )}

            {/* ── Property Condition & Amenities ── */}
            <Section label="Condition & Amenities" icon="check-circle" expanded={expanded.condition} onToggle={() => toggle('condition')}>
              <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Condition</Text>
              <PillRow options={CONDITION_OPTS} selected={draft.condition} onSelect={(v) => set({ condition: v })} colors={colors} />
              <Text style={[fs.subLabel, { color: colors.mutedForeground, marginTop: 10 }]}>Must-Have Amenities</Text>
              <View style={fs.checkGrid}>
                {AMENITIES_ALL.map((a) => (
                  <CheckChip key={a} label={a} selected={draft.amenities.includes(a)}
                    onToggle={() => toggleArr('amenities', a)} colors={colors} />
                ))}
              </View>
            </Section>

            {/* ── Seller & Verification ── */}
            <Section label="Seller & Verification" icon="shield" expanded={expanded.verified} onToggle={() => toggle('verified')}>
              <Text style={[fs.subLabel, { color: colors.mutedForeground }]}>Seller Type</Text>
              <PillRow options={SELLER_TYPES} labels={SELLER_TYPE_LABELS} selected={draft.sellerType || 'Any'}
                onSelect={(v) => set({ sellerType: v })} colors={colors} />
              <NavyGradientPressable onPress={() => set({ verifiedOnly: !draft.verifiedOnly })}
                 style={[fs.toggleRow, popupOptionStyle(colors, draft.verifiedOnly), { marginTop: 12 }]}>
                <Feather name="shield" size={16} color={draft.verifiedOnly ? colors.marketplaceBlue : colors.mutedForeground} />
                <View style={{ flex: 1 }}>
                  <Text style={[fs.toggleLabel, { color: draft.verifiedOnly ? colors.marketplaceBlue : colors.foreground }]}>Verified Listings Only</Text>
                  <Text style={[fs.toggleSub, { color: colors.mutedForeground }]}>Show only OG-verified properties</Text>
                </View>
                <Feather name={draft.verifiedOnly ? 'check-circle' : 'circle'} size={18} color={draft.verifiedOnly ? colors.marketplaceGold : colors.mutedForeground} />
              </NavyGradientPressable>
            </Section>

            {/* ── Listing Age ── */}
            <Section label="Listing Date" icon="calendar" expanded={expanded.listingAge} onToggle={() => toggle('listingAge')}>
              <PillRow
                options={LISTING_AGE_OPTS.map((o) => o.label)}
                selected={LISTING_AGE_OPTS.find((o) => o.value === draft.listingAge)?.label ?? 'Anytime'}
                onSelect={(v) => { const opt = LISTING_AGE_OPTS.find((o) => o.label === v); if (opt) set({ listingAge: opt.value }); }}
                colors={colors}
              />
            </Section>

            {/* ── Sort ── */}
            <Section label="Sort By" icon="bar-chart-2" expanded={expanded.sort} onToggle={() => toggle('sort')}>
              <View style={fs.sortGrid}>
                {SORT_OPTIONS.map((s) => (
                  <Pressable key={s.value} onPress={() => set({ sortBy: s.value })}
                      style={[fs.sortChip, popupOptionStyle(colors, draft.sortBy === s.value)]}>
                      <Feather name={s.icon as any} size={13} color={draft.sortBy === s.value ? colors.marketplaceBlue : colors.mutedForeground} />
                      <Text style={[fs.sortChipText, { color: draft.sortBy === s.value ? colors.marketplaceBlue : colors.foreground, fontWeight: draft.sortBy === s.value ? '600' : '400' }]}>{s.label}</Text>
                  </Pressable>
                ))}
              </View>
            </Section>

          </ScrollView>

          {/* Sticky apply button */}
          <View style={[fs.footer, { borderTopColor: colors.marketplaceBorder }]}>
            <NavyGradientPressable
              onPress={onApply}
              accessibilityRole="button"
              accessibilityLabel={draftResultCount > 0
                ? `Show ${draftResultCount} ${draftResultCount === 1 ? 'property' : 'properties'}`
                : 'Apply filters with no matching properties'}
              testID="explore-filter-apply"
              style={[
                fs.applyBtn,
                glassControlStyle(colors, draftResultCount > 0 ? 'gold' : 'secondary'),
                draftResultCount <= 0 && { opacity: 0.7 },
              ]}
            >
              <Text style={[fs.applyBtnText, { color: draftResultCount > 0 ? colors.primaryActionForeground : colors.mutedForeground }]}>
                {draftResultCount > 0 ? `Show ${draftResultCount} Properties` : '0 Properties Found'}
              </Text>
              <Feather name="arrow-right" size={16} color={draftResultCount > 0 ? colors.primaryActionForeground : colors.mutedForeground} />
            </NavyGradientPressable>
          </View>
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

// ── Section collapsible ────────────────────────────────────────────────────────

function Section({ label, icon, expanded, onToggle, children }: {
  label: string; icon: string; expanded?: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[fs.section, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: Boolean(expanded) }}
        style={({ pressed }) => [fs.sectionHeader, { opacity: pressed ? 0.78 : 1 }]}
      >
        <View style={[fs.sectionIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
          <Feather name={icon as any} size={15} color={colors.marketplaceBlue} />
        </View>
        <Text style={[fs.sectionLabel, { color: colors.foreground }]}>{label}</Text>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={colors.mutedForeground} />
      </Pressable>
      {expanded && (
        <View style={[fs.sectionBody, { borderTopColor: colors.marketplaceBorder }]}>
          {children}
        </View>
      )}
    </View>
  );
}

// ── Reusable pill row ──────────────────────────────────────────────────────────

function PillRow({ options, selected, onSelect, colors, labels = {} }: { options: string[]; selected: string; onSelect: (v: string) => void; colors: any; labels?: Record<string, string> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onSelect(o)}
           style={[fs.pill, popupOptionStyle(colors, selected === o)]}>
            <Text style={[fs.pillText, { color: selected === o ? colors.marketplaceBlue : colors.foreground, fontWeight: selected === o ? '600' : '400' }]}>{labels[o] ?? o}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ── Check chip ─────────────────────────────────────────────────────────────────

function CheckChip({ label, selected, onToggle, colors }: { label: string; selected: boolean; onToggle: () => void; colors: any }) {
  return (
    <NavyGradientPressable onPress={onToggle} style={[fs.checkChip, popupOptionStyle(colors, selected)]}>
      <Feather name={selected ? 'check-circle' : 'circle'} size={12} color={selected ? colors.marketplaceGold : colors.mutedForeground} />
      <Text style={[fs.checkChipText, { color: selected ? colors.marketplaceBlue : colors.foreground }]}>{label}</Text>
    </NavyGradientPressable>
  );
}

// ── Range input ────────────────────────────────────────────────────────────────

function RangeInput({ label, value, placeholder, onChangeText, colors }: { label: string; value: string; placeholder: string; onChangeText: (v: string) => void; colors: any }) {
  return (
    <View style={[fs.rangeInput, { backgroundColor: colors.marketplaceInput, borderColor: colors.marketplaceBorder }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.marketplaceBlue}05` }]} />
      <Text style={[fs.rangeLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput value={value} onChangeText={(v) => onChangeText(v.replace(/[^0-9]/g, ''))}
        placeholder={placeholder} placeholderTextColor={colors.mutedForeground}
        keyboardType="numeric" style={[fs.rangeInputText, { color: colors.foreground }]} />
    </View>
  );
}


// ══════════════════════════════════════════════════════════════════════════════
// Projects list
// ══════════════════════════════════════════════════════════════════════════════

function ProjectsList({ staticProjects, devProjects, loading, loadError, onRetry, router, colors }: {
  staticProjects: any[];
  devProjects: DeveloperProject[];
  loading: boolean;
  loadError: boolean;
  onRetry: () => void;
  router: any;
  colors: any;
}) {
  const all = [...staticProjects, ...devProjects];
  if (all.length === 0 && loading) return (
    <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 32 }}>
      <ActivityIndicator size="small" color={colors.action} />
      <Text style={{ color: colors.mutedForeground, fontSize: 14, marginTop: 10 }}>Loading projects…</Text>
    </View>
  );
  if (all.length === 0 && loadError) return (
    <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 32 }}>
      <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center' }}>Projects could not be loaded right now.</Text>
      <NavyGradientPressable onPress={onRetry} style={[{ padding: 8 }, glassControlStyle(colors, 'utility')]}>
        <Text style={{ color: colors.action, fontSize: 14 }}>Try again</Text>
      </NavyGradientPressable>
    </View>
  );
  if (all.length === 0) return (
    <NoResultsView colors={colors} message="No projects yet — check back soon." onAdjust={() => {}} onClear={() => {}} />
  );
  return (
    <>
      {staticProjects.map((proj) => (
        <AnimatedReveal key={`static-${proj.id}`} distance={14}>
          <Pressable onPress={() => router.push(`/project/${proj.id}` as any)} accessibilityRole="button" accessibilityLabel={`View ${proj.name}`} style={[pj.card, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }]}>
            <Image source={proj.image} style={pj.image} resizeMode="cover" />
            <View style={pj.body}>
              <View style={pj.topline}>
                <View style={[pj.badge, { backgroundColor: colors.marketplaceLightBlue }]}>
                  <Text style={[pj.badgeText, { color: colors.marketplaceBlue }]}>{proj.category}</Text>
                </View>
                <Text style={[pj.sampleLabel, { color: colors.marketplaceGoldForeground }]}>SAMPLE</Text>
              </View>
              <Text style={[pj.name, { color: colors.marketplaceNavy }]} numberOfLines={2}>{proj.name}</Text>
              <Text style={[pj.dev, { color: colors.marketplaceMuted }]} numberOfLines={1}>{proj.developer}</Text>
              <View style={pj.meta}>
                <Feather name="map-pin" size={11} color={colors.marketplaceBlue} />
                <Text style={[pj.metaText, { color: colors.marketplaceMuted }]} numberOfLines={1}>{proj.location}</Text>
              </View>
              <Text style={[pj.price, { color: colors.marketplaceNavy }]}>{proj.priceRange}</Text>
            </View>
            <Feather name="arrow-up-right" size={16} color={colors.marketplaceBlue} style={pj.arrow} />
          </Pressable>
        </AnimatedReveal>
      ))}
      {loading && devProjects.length === 0 && (
        <View style={{ alignItems: 'center', paddingVertical: 18 }}>
          <ActivityIndicator size="small" color={colors.action} />
          <Text style={{ color: colors.mutedForeground, fontSize: 13, marginTop: 8 }}>Loading approved projects…</Text>
        </View>
      )}
      {loadError && devProjects.length === 0 && (
        <View style={{ alignItems: 'center', paddingVertical: 18 }}>
          <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' }}>Approved projects could not be loaded.</Text>
          <NavyGradientPressable onPress={onRetry} style={[{ padding: 8 }, glassControlStyle(colors, 'utility')]}>
            <Text style={{ color: colors.action, fontSize: 13 }}>Try again</Text>
          </NavyGradientPressable>
        </View>
      )}
      {devProjects.map((dp) => (
        <AnimatedReveal key={`developer-${dp.id}`} distance={14}>
          <Pressable onPress={() => router.push(`/project/${dp.id}` as any)} accessibilityRole="button" accessibilityLabel={`View ${dp.name}`} style={[pj.card, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }]}>
            {dp.coverImageUri ? (
              <Image source={{ uri: dp.coverImageUri }} style={pj.image} resizeMode="cover" />
            ) : (
              <View style={[pj.imagePlaceholder, { backgroundColor: colors.marketplaceNavy }]}>
                <Feather name="layers" size={22} color={colors.marketplaceGold} />
              </View>
            )}
            <View style={pj.body}>
              <View style={pj.topline}>
                <View style={[pj.badge, { backgroundColor: colors.marketplaceLightBlue }]}>
                  <Text style={[pj.badgeText, { color: colors.marketplaceBlue }]}>{dp.type || 'Development'}</Text>
                </View>
                <Text style={[pj.statusText, { color: colors.marketplaceMuted }]} numberOfLines={1}>
                  {dp.developmentStatus || dp.status}
                </Text>
              </View>
              <Text style={[pj.name, { color: colors.marketplaceNavy }]} numberOfLines={2}>{dp.name}</Text>
              {(dp.tagline || dp.shortDescription) ? (
                <Text style={[pj.dev, { color: colors.marketplaceMuted }]} numberOfLines={1}>
                  {dp.tagline || dp.shortDescription}
                </Text>
              ) : null}
              <View style={pj.meta}>
                <Feather name="map-pin" size={11} color={colors.marketplaceBlue} />
                <Text style={[pj.metaText, { color: colors.marketplaceMuted }]} numberOfLines={1}>
                  {[dp.area, dp.city || dp.district].filter(Boolean).join(', ') || 'Location not provided'}
                </Text>
              </View>
              <Text style={[pj.price, { color: colors.marketplaceNavy }]}>
                {dp.startingPrice > 0 ? `From PKR ${formatPKR(dp.startingPrice)}` : 'Contact for price'}
              </Text>
            </View>
            <Feather name="arrow-up-right" size={16} color={colors.marketplaceBlue} style={pj.arrow} />
          </Pressable>
        </AnimatedReveal>
      ))}
    </>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Recently Viewed row
// ══════════════════════════════════════════════════════════════════════════════

function RecentlyViewedRow({ items, colors, router }: { items: VisitRecord[]; colors: any; router: any }) {
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={[rv.heading, { color: colors.foreground }]}>Recently Viewed</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
        {items.map((v, index) => (
          <Pressable key={`${v.propertyId}-${v.viewedAt}-${index}`} onPress={() => router.push(`/property/${v.propertyId}` as any)}
            style={[rv.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[rv.type, { color: colors.primary }]}>{v.propertyType}</Text>
            <Text style={[rv.title, { color: colors.foreground }]} numberOfLines={2}>{v.propertyTitle}</Text>
            <Text style={[rv.price, { color: colors.foreground }]}>PKR {formatPKR(v.propertyPrice)}</Text>
            <Text style={[rv.city, { color: colors.mutedForeground }]}>{v.propertyCity}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// No Results view
// ══════════════════════════════════════════════════════════════════════════════

function NoResultsView({ colors, message, onAdjust, onClear }: { colors: any; message?: string; onAdjust: () => void; onClear: () => void }) {
  return (
    <View style={[nr.wrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[nr.icon, { backgroundColor: colors.accent }]}>
        <Feather name="search" size={24} color={colors.accentForeground} />
      </View>
      <Text style={[nr.title, { color: colors.foreground }]}>No Properties Found</Text>
      <Text style={[nr.sub, { color: colors.mutedForeground }]}>
        {message ?? 'Try adjusting your filters or expanding your search area.'}
      </Text>
      <View style={nr.suggestions}>
        {[
          'Increase your budget range',
          'Select additional cities',
          'Remove some specific filters',
          'Try a broader property type',
        ].map((s) => (
          <Text key={s} style={[nr.suggestion, { color: colors.mutedForeground }]}>{s}</Text>
        ))}
      </View>
      <View style={nr.btnRow}>
        <NavyGradientPressable onPress={onAdjust} style={[nr.btn, glassControlStyle(colors, 'gold')]}>
          <Text style={[nr.btnText, { color: colors.primaryActionForeground }]}>Adjust Filters</Text>
        </NavyGradientPressable>
        <Pressable onPress={onClear} style={[nr.btn, glassControlStyle(colors, 'secondary')]}>
          <Text style={[nr.btnText, { color: colors.foreground }]}>Clear All</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ExplorePagination({
  currentPage,
  totalPages,
  loading,
  colors,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  loading: boolean;
  colors: any;
  onPageChange: (page: number) => void | Promise<void>;
}) {
  const items = paginationItems(currentPage, totalPages);

  return (
    <View style={ex.pagination}>
      <Pressable
        accessibilityLabel="Previous properties page"
        disabled={loading || currentPage === 1}
        onPress={() => onPageChange(currentPage - 1)}
        style={({ pressed }) => [
          ex.paginationButton,
          glassControlStyle(colors, 'secondary'),
          (loading || currentPage === 1) && ex.paginationDisabled,
          pressed && !loading && currentPage > 1 && ex.paginationPressed,
        ]}
      >
        <Feather name="chevron-left" size={19} color={colors.action} />
      </Pressable>

      {items.map((item, index) => item === 'ellipsis' ? (
        <View key={`ellipsis-${index}`} style={ex.paginationEllipsis}>
          <Text style={[ex.paginationEllipsisText, { color: colors.mutedForeground }]}>…</Text>
        </View>
      ) : (
        <Pressable
          key={item}
          accessibilityLabel={`Properties page ${item}`}
          accessibilityState={{ selected: currentPage === item }}
          disabled={loading}
          onPress={() => onPageChange(item)}
          style={({ pressed }) => [
            ex.paginationButton,
            glassControlStyle(colors, currentPage === item ? 'selected' : 'secondary'),
            currentPage === item && ex.paginationActive,
            pressed && !loading && ex.paginationPressed,
          ]}
        >
          <Text style={[
            ex.paginationText,
            { color: currentPage === item ? colors.selectionForeground : colors.foreground },
          ]}>
            {item}
          </Text>
        </Pressable>
      ))}

      <Pressable
        accessibilityLabel="Next properties page"
        disabled={loading || currentPage === totalPages}
        onPress={() => onPageChange(currentPage + 1)}
        style={({ pressed }) => [
          ex.paginationButton,
          glassControlStyle(colors, 'secondary'),
          (loading || currentPage === totalPages) && ex.paginationDisabled,
          pressed && !loading && currentPage < totalPages && ex.paginationPressed,
        ]}
      >
        <Feather name="chevron-right" size={19} color={colors.action} />
      </Pressable>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Styles
// ══════════════════════════════════════════════════════════════════════════════

const ex = StyleSheet.create({
  screen:          { flex: 1 },
  stickyHeader:    { borderBottomWidth: 0, paddingHorizontal: 10, paddingBottom: 3 },
  exploreHeading:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 7 },
  exploreHeadingCopy: { flex: 1 },
  exploreTitle:    { fontFamily: 'Inter_700Bold', fontSize: 22, lineHeight: 26, letterSpacing: -0.3 },
  exploreSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15, marginTop: 1 },
  mapScreen:       { flex: 1 },
  mapScreenHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  mapScreenBack:   { width: 86, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: 13, borderWidth: 1, shadowColor: '#001F3F', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  mapScreenBackText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  mapScreenHeading: { position: 'absolute', left: 100, right: 100, alignItems: 'center', justifyContent: 'center' },
  mapScreenTitle:   { fontFamily: 'Inter_700Bold', fontSize: 17, lineHeight: 21, letterSpacing: -0.35 },
  mapScreenSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14, marginTop: 1 },
  mapScreenHeaderSide: { width: 86 },
  mapStage:        { flex: 1, position: 'relative' },
  mapSearchOverlay: { position: 'absolute', top: 14, left: 60, right: 18, zIndex: 10 },
  mapSearchBar:    { height: 46, minHeight: 46, borderRadius: 17, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 7, gap: 8, shadowColor: '#001F3F', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  mapSearchIconWrap: { width: 20, height: 28, alignItems: 'center', justifyContent: 'center' },
  mapSearchInput:  { flex: 1, minWidth: 0, fontFamily: 'Inter_400Regular', fontSize: 13, paddingVertical: 0 },
  mapSearchClear: { width: 28, height: 32, alignItems: 'center', justifyContent: 'center' },
  mapFilterButton: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  mapSuggestions:  { marginTop: 8, borderRadius: 16, borderWidth: 1, overflow: 'hidden', shadowColor: '#001F3F', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  mapSuggestionsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingTop: 12, paddingBottom: 8 },
  mapSuggestionsLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2 },
  mapSuggestionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, paddingVertical: 11 },
  mapSuggestionIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mapSuggestionText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  mapSuggestionSub: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  mapActions:      { flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  mapActionBack:   { flex: 1, height: 50, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', shadowColor: '#001F3F', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  mapActionBackText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  mapActionDone:   { flex: 1, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: '#001F3F', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  mapActionDoneText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  headerIntro:     { paddingTop: 2, paddingBottom: 15 },
  headerEyebrow:   { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 2, marginBottom: 5 },
  headerTitle:     { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 25, lineHeight: 30 },
  // Purpose toggle
  purposeRow:      { flexDirection: 'row', gap: 4, marginBottom: 7, alignSelf: 'stretch', alignItems: 'center' },
  purposeTab:      { flex: 1, minWidth: 0, minHeight: 30, paddingHorizontal: 4, paddingVertical: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 0, borderRadius: 16 },
  purposeTabText:  { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.1 },
  // Search row
  searchRow:       { flexDirection: 'row', gap: 7, marginBottom: 3 },
  searchBar:       { flex: 1, height: 34, borderRadius: 18, borderWidth: 1, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingRight: 9 },
  searchIcon:      { paddingHorizontal: 10, zIndex: 1 },
  searchInput:     { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, zIndex: 1, paddingVertical: 0 },
  filterBtn:       { width: 34, height: 34, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowOpacity: 0.12, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  filterDot:       { position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  filterStatusDot: { position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4, borderWidth: 1 },
  filterDotText:   { fontFamily: 'Inter_700Bold', fontSize: 8 },
  // Recent searches
  recentDropdown:  { borderRadius: 14, borderWidth: 1, marginBottom: 6, overflow: 'hidden' },
  recentHeader:    { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
  recentLabel:     { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1 },
  recentClear:     { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  recentItem:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  recentItemText:  { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12 },
  geoStatus:       { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, marginBottom: 10 },
  geoStatusText:   { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 15 },
  // Quick filters
  quickFilters:    { gap: 6, paddingTop: 5, paddingBottom: 7, paddingRight: 3 },
  quickChip:       { minHeight: 23, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 13, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 3 },
  returnToProperties: { alignSelf: 'flex-start', marginBottom: 10 },
  quickChipText:   { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  quickChipDot:    { width: 5, height: 5, borderRadius: 2.5, marginLeft: 1 },
  // Active filter chips
  chipRow:         { gap: 8, paddingVertical: 4, paddingBottom: 10 },
  chip:            { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 18, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  chipText:        { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  clearAll:        { borderRadius: 18, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  clearAllText:    { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  // Result bar
  resultBar:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', rowGap: 6, marginBottom: 7, minHeight: 24 },
  resultCount:     { flexShrink: 1, marginRight: 6, fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.1 },
  resultBarRight:  { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, alignItems: 'center' },
  saveBtn:         { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 4 },
  saveBtnText:     { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  sortBtn:         { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 13, paddingHorizontal: 8, paddingVertical: 5, shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  sortBtnText:     { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  previewMapShadow: { borderRadius: 15, marginBottom: 10, shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  previewMapWrap: { height: 154, borderRadius: 15, overflow: 'hidden', borderWidth: 1, position: 'relative' },
  mapCountPill: { position: 'absolute', top: 8, left: 8, borderRadius: 11, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  mapCountText: { fontFamily: 'Inter_700Bold', fontSize: 8 },
  openFullMap: { position: 'absolute', right: 8, bottom: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 4, shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  openFullMapText: { fontFamily: 'Inter_600SemiBold', fontSize: 8 },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  sectionAccent: { width: 3, height: 13, borderRadius: 2 },
  sectionHeading: { fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 17 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6, marginBottom: 1 },
  typeTile: { width: '23.5%', height: 42, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 1, shadowOpacity: 0.07, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  typeIconWrap: { width: 24, height: 23, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  typeTileText: { fontFamily: 'Inter_600SemiBold', fontSize: 8, maxWidth: '96%' },
  trendingSection: { marginTop: 10, marginBottom: 14 },
  trendingChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  trendingChip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 5 },
  trendingText: { fontFamily: 'Inter_500Medium', fontSize: 9 },
  // Page navigation
  pagination:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 8, paddingBottom: 22 },
  paginationButton:{ width: 46, height: 46, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  paginationActive:{ shadowColor: '#001F3F', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  paginationDisabled:{ opacity: 0.38 },
  paginationPressed:{ transform: [{ scale: 0.96 }], opacity: 0.82 },
  paginationText:  { fontFamily: 'Inter_700Bold', fontSize: 15 },
  paginationEllipsis:{ width: 24, height: 46, alignItems: 'center', justifyContent: 'center' },
  paginationEllipsisText:{ fontFamily: 'Inter_700Bold', fontSize: 15 },
  // Save modal
  modalBackdrop:   { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 },
  saveModal:       { width: '100%', borderRadius: 20, borderWidth: 1, padding: 24 },
  saveModalTitle:  { fontFamily: 'Inter_700Bold', fontSize: 18, marginBottom: 6 },
  saveModalSub:    { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginBottom: 18 },
  saveModalInput:  { height: 48, borderRadius: 13, borderWidth: 1, overflow: 'hidden', marginBottom: 18, flexDirection: 'row', alignItems: 'center' },
  saveModalInputText: { flex: 1, paddingHorizontal: 14, fontFamily: 'Inter_400Regular', fontSize: 13, zIndex: 1 },
  saveModalBtns:   { flexDirection: 'row', gap: 10 },
  saveModalCancel: { flex: 1, height: 40, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  saveModalCancelText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  saveModalConfirm: { flex: 1, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  saveModalConfirmText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});

const fs = StyleSheet.create({
  root:          { flex: 1, justifyContent: 'flex-end' },
  backdrop:      { ...StyleSheet.absoluteFill },
  sheet:         { maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24 },
  handle:        { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginTop: 2, marginBottom: 16 },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 },
  headerMain:    { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11 },
  headerIcon:    { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  headerCopy:    { flex: 1, minWidth: 0 },
  eyebrow:       { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.5, marginBottom: 2 },
  title:         { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 22, lineHeight: 27 },
  subtitle:      { fontFamily: 'Inter_500Medium', fontSize: 10, marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resetButton:   { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  reset:         { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  closeButton:   { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  // Section
  section:       { borderWidth: 1, borderRadius: 15, marginBottom: 8, overflow: 'hidden' },
  sectionHeader: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 11, paddingVertical: 8 },
  sectionIcon:   { width: 31, height: 31, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sectionLabel:  { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  sectionBody:   { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 15, borderTopWidth: StyleSheet.hairlineWidth },
  subLabel:      { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 0.4, marginBottom: 8 },
  // Type grid
  typeGrid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip:      { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeChipText:  { fontFamily: 'Inter_500Medium', fontSize: 11 },
  // City grid
  cityGrid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cityChip:      { borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 5 },
  cityChipText:  { fontFamily: 'Inter_500Medium', fontSize: 11 },
  // Preset chips
  presetChip:    { borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  presetChipText:{ fontFamily: 'Inter_500Medium', fontSize: 10 },
  // Range
  rangeRow:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rangeInput:    { flex: 1, height: 44, borderRadius: 13, borderWidth: 1, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 },
  rangeLabel:    { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  rangeInputText:{ flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, zIndex: 1 },
  dash:          { fontFamily: 'Inter_500Medium', fontSize: 12 },
  // Pills
  pill:          { borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  pillText:      { fontFamily: 'Inter_500Medium', fontSize: 11 },
  // Check chips
  checkGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  checkChip:     { borderRadius: 18, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 5 },
  checkChipText: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  // Toggle
  toggleRow:     { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  toggleLabel:   { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  toggleSub:     { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 2 },
  // Sort
  sortGrid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sortChip:      { width: '48%', borderRadius: 13, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  sortChipText:  { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 10 },
  // Apply button
  footer:        { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 4 },
  applyBtn:      { minHeight: 50, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  applyBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});

const map = StyleSheet.create({
  container:       { height: 420, borderRadius: 18, overflow: 'hidden', marginBottom: 20, position: 'relative' },
  pin:             { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  pinText:         { fontFamily: 'Inter_700Bold', fontSize: 9, color: '#FFFDF7' },
  preview:         { position: 'absolute', bottom: 14, left: 14, right: 14, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  previewType:     { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8, marginBottom: 2 },
  previewPrice:    { fontFamily: 'Inter_700Bold', fontSize: 16 },
  previewSub:      { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  webFallback:     { height: 180, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  webFallbackText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, textAlign: 'center' },
  webFallbackSub:  { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'center', marginTop: 6 },
});

const pj = StyleSheet.create({
  card:            { flexDirection: 'row', alignItems: 'stretch', borderRadius: 20, borderWidth: 1, marginBottom: 16, overflow: 'hidden', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  image:           { width: 112, minHeight: 142 },
  imagePlaceholder:{ width: 112, minHeight: 142, alignItems: 'center', justifyContent: 'center' },
  body:            { flex: 1, minWidth: 0, padding: 13, gap: 4 },
  topline:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  badge:           { alignSelf: 'flex-start', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, maxWidth: '72%' },
  badgeText:       { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.35 },
  sampleLabel:     { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  statusText:      { flexShrink: 1, fontFamily: 'Inter_600SemiBold', fontSize: 9, textAlign: 'right' },
  name:            { fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 19, marginTop: 2 },
  dev:             { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  meta:            { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaText:        { fontFamily: 'Inter_400Regular', fontSize: 10, flex: 1 },
  price:           { fontFamily: 'Inter_700Bold', fontSize: 12, marginTop: 'auto' },
  arrow:           { alignSelf: 'flex-start', marginTop: 12, marginRight: 11 },
});

const rv = StyleSheet.create({
  heading: { fontFamily: 'Inter_700Bold', fontSize: 15, marginBottom: 12 },
  card:    { width: 160, borderRadius: 14, padding: 12, gap: 3 },
  type:    { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1, marginBottom: 2 },
  title:   { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 16 },
  price:   { fontFamily: 'Inter_700Bold', fontSize: 13, marginTop: 4 },
  city:    { fontFamily: 'Inter_400Regular', fontSize: 10 },
});

const nr = StyleSheet.create({
  wrap:       { borderRadius: 20, padding: 28, alignItems: 'center', marginTop: 20 },
  icon:       { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title:      { fontFamily: 'Inter_700Bold', fontSize: 17, marginBottom: 8 },
  sub:        { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 18, marginBottom: 16 },
  suggestions:{ alignSelf: 'flex-start', width: '100%', marginBottom: 22 },
  suggestion: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 22 },
  btnRow:     { flexDirection: 'row', gap: 10 },
  btn:        { flex: 1, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  btnText:    { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
