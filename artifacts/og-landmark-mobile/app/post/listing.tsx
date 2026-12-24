/**
 * OG Landmark — Property Listing Wizard (Full Spec)
 * Single-page flow: Type → Location → Basic → Type-Specific → Features → Media → Docs → Preview
 * 20 property types with per-type dynamic fields.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator, Alert, BackHandler, Image, Linking, Platform,
  Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { useAuth } from '@/context/AuthContext';
import {
  addUserListing,
  getUserListingByApiId,
  updateUserListing,
  type UserListing,
} from '@/lib/listingsStore';
import { uploadMultipleImages, uploadVideo } from '@/lib/api';
import { getListingVideoExportOptions } from '@/lib/listingVideoOptions';
import { getMediaPermissionRecovery } from '@/lib/mediaPermissionRecovery';
import { LocationPicker, PinnedMapCard } from '@/components/LocationPicker';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { okaraDistrict } from '@/lib/cities';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ── Constants ──────────────────────────────────────────────────────────────────

type PropCategory =
  | 'residential'
  | 'plot'
  | 'agricultural'
  | 'commercial'
  | 'industrial'
  | 'project';

type PropType = {
  key: string;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  category: PropCategory;
  purposes: string[];   // which purposes apply
};

const PROPERTY_TYPES: PropType[] = [
  // Residential
  { key: 'House',              icon: 'home',      label: 'House',              category: 'residential', purposes: ['Sale', 'Rent'] },
  { key: 'Apartment',         icon: 'layers',    label: 'Apartment / Flat',   category: 'residential', purposes: ['Sale', 'Rent'] },
  { key: 'Upper Portion',     icon: 'arrow-up',  label: 'Upper Portion',      category: 'residential', purposes: ['Sale', 'Rent'] },
  { key: 'Lower Portion',     icon: 'arrow-down',label: 'Lower Portion',      category: 'residential', purposes: ['Sale', 'Rent'] },
  { key: 'Room',               icon: 'square',    label: 'Room',               category: 'residential', purposes: ['Rent'] },
  { key: 'Villa',              icon: 'home',      label: 'Villa',              category: 'residential', purposes: ['Sale', 'Rent'] },
  { key: 'Farm House',        icon: 'home',      label: 'Farm House',         category: 'residential', purposes: ['Sale', 'Rent'] },
  // Plots
  { key: 'Residential Plot',  icon: 'map-pin',   label: 'Residential Plot',   category: 'plot',        purposes: ['Sale'] },
  { key: 'Commercial Plot',   icon: 'map-pin',   label: 'Commercial Plot',    category: 'plot',        purposes: ['Sale'] },
  // Agricultural
  { key: 'Agricultural Land', icon: 'map',       label: 'Agricultural Land',  category: 'agricultural',purposes: ['Sale', 'Lease'] },
  { key: 'Farm / Orchard',    icon: 'feather',   label: 'Farm / Orchard',     category: 'agricultural',purposes: ['Sale', 'Lease'] },
  // Commercial
  { key: 'Shop',               icon: 'shopping-bag', label: 'Shop',            category: 'commercial',  purposes: ['Sale', 'Rent'] },
  { key: 'Office',             icon: 'monitor',   label: 'Office',             category: 'commercial',  purposes: ['Sale', 'Rent'] },
  { key: 'Building / Plaza',  icon: 'grid',      label: 'Building / Plaza',   category: 'commercial',  purposes: ['Sale', 'Rent'] },
  { key: 'Warehouse',          icon: 'archive',   label: 'Warehouse',          category: 'commercial',  purposes: ['Sale', 'Rent'] },
  { key: 'Showroom',           icon: 'eye',       label: 'Showroom',           category: 'commercial',  purposes: ['Sale', 'Rent'] },
  // Industrial
  { key: 'Factory',            icon: 'zap',       label: 'Factory / Industrial', category: 'industrial', purposes: ['Sale', 'Rent'] },
  { key: 'Industrial Land',   icon: 'layout',    label: 'Industrial Land',    category: 'industrial',  purposes: ['Sale', 'Lease'] },
  // Projects
  { key: 'Housing Society',   icon: 'home',      label: 'Housing Society',    category: 'project',     purposes: ['Sale'] },
  { key: 'Apartment Project', icon: 'layers',    label: 'Apt / Villa Project',category: 'project',     purposes: ['Sale'] },
];

const TYPE_GROUPS: { label: string; category: PropCategory; icon: keyof typeof Feather.glyphMap }[] = [
  { label: 'Residential', category: 'residential', icon: 'home' },
  { label: 'Plots',        category: 'plot',        icon: 'map' },
  { label: 'Agricultural', category: 'agricultural', icon: 'sun' },
  { label: 'Commercial',   category: 'commercial',  icon: 'briefcase' },
  { label: 'Industrial',   category: 'industrial',  icon: 'tool' },
  { label: 'Projects',     category: 'project',     icon: 'layers' },
];

const PRIMARY_TYPE_TILES: { key: string; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'House', label: 'House', icon: 'home' },
  { key: 'Apartment', label: 'Apartment', icon: 'grid' },
  { key: 'Residential Plot', label: 'Plot', icon: 'map-pin' },
  { key: 'Shop', label: 'Commercial', icon: 'briefcase' },
];

const PURPOSES = ['Sale', 'Rent', 'Lease'] as const;
type Purpose = (typeof PURPOSES)[number];

const AREA_UNITS = ['Marla', 'Kanal', 'Acre'] as const;
const FACING_OPTS = ['East', 'West', 'North', 'South', 'Corner'];
const CITIES = okaraDistrict.cities;

const FEATURES_BY_CAT: Record<PropCategory, string[]> = {
  residential:  ['Electricity', 'Gas', 'Water', 'Sewerage', 'Internet', 'Solar', 'Backup Generator',
                  'Security', 'CCTV', 'Parking', 'Lawn / Garden', 'Servant Quarter', 'Drawing Room',
                  'Dining Room', 'TV Lounge', 'Store Room', 'Terrace', 'Balcony', 'Garage'],
  plot:         ['Corner', 'Park Facing', 'Mosque Facing', 'Main Boulevard', 'Main Road', 'Electricity',
                  'Gas', 'Water', 'Sewerage', 'Gated / Boundary Wall', 'Possession Ready', 'Developed', 'Balloted'],
  agricultural: ['Nehri Water', 'Tube Well', 'Solar Tube Well', 'Electric Tube Well', 'Diesel Tube Well',
                  'Electricity', 'Road Access', 'Paved Road', 'Boundary Wall', 'Fencing', 'Farmhouse',
                  'Orchard', 'Irrigation Channel', 'Nearby Canal', 'Livestock Area', 'Store / Warehouse'],
  commercial:   ['Main Road', 'Corner', 'Parking', 'Electricity', 'Gas', 'Water', 'Lift', 'Escalator',
                  'Reception', 'Washrooms', 'Backup Generator', 'Solar', 'CCTV', 'Security', 'Internet',
                  'AC', 'Fire Safety'],
  industrial:   ['Electricity', 'Gas', 'Water', 'Tube Well', 'Truck Access', 'Loading Dock',
                  'High Ceiling', 'Road Frontage', 'Security', 'CCTV', 'Fire Safety', 'Labour Facilities',
                  'Industrial Zone', 'Drainage'],
  project:      ['Gated Community', 'Security', 'CCTV', 'Park', 'Mosque', 'School', 'Commercial Area',
                  'Gym', 'Swimming Pool', 'Community Hall', 'Electricity', 'Gas', 'Water', 'Sewerage',
                  'Backup Power', 'Underground Utilities', 'NOC Approved'],
};

const DOCUMENTS_BY_CAT: Record<PropCategory, string[]> = {
  residential:  ['Ownership Documents', 'Sale Deed', 'Allotment Letter', 'Registry', 'Other'],
  plot:         ['Allotment Letter', 'Registry', 'Sale Deed', 'NOC', 'Ownership Documents', 'Other'],
  agricultural: ['Fard', 'Registry', 'Mutation', 'Ownership Documents', 'NOC / Legal Status', 'Other'],
  commercial:   ['Ownership Documents', 'Sale Deed', 'Registry', 'Commercial Approval', 'NOC', 'Other'],
  industrial:   ['Ownership Documents', 'Industrial NOC', 'Approvals', 'Registry', 'Other'],
  project:      ['Project Documents', 'NOC Status', 'Developer Approval', 'Payment Plan Details', 'Other'],
};

const OWNERSHIP_OPTS = ['Owner', 'Authorized Agent', 'Developer', 'Company'];
const OWNERSHIP_LABELS: Record<string, string> = {
  'Authorized Agent': 'Authorized Business Associate',
};
const NEARBY_PLACE_OPTIONS = ['School', 'Hospital', 'Mosque', 'Park', 'Market', 'Public transport'];

// ── Form type ──────────────────────────────────────────────────────────────────

type Form = {
  // Step 1
  propertyType:      string;
  purpose:           string;
  // Step 2 – Location
  city:              string;
  locality:          string;
  society:           string;
  block:             string;
  street:            string;
  landmark:          string;
  latitude:          number | null;
  longitude:         number | null;
  fullAddress:       string;
  streetAddress:     string;
  placeId:           string;
  district:          string;
  tehsil:            string;
  province:          string;
  postalCode:        string;
  country:           string;
  locationAccuracy:  number | null;
  locationSource:    string;
  // Step 3 – Basic
  title:             string;
  price:             string;
  isNegotiable:      boolean;
  area:              string;
  areaUnit:          string;
  // Step 4 – Type-specific (shared fields used across types)
  bedrooms:          string;
  bathrooms:         string;
  floors:            string;
  coveredArea:       string;
  furnishing:        string;
  constructionYear:  string;
  subType:           string;
  parking:           string;
  facing:            string;
  isCorner:          boolean;
  isMainRoad:        boolean;
  isParkFacing:      boolean;
  // House / Villa extras
  roadFront:         string;
  plotDimensions:    string;
  drawingRoom:       boolean;
  diningRoom:        boolean;
  tvLounge:          boolean;
  kitchen:           boolean;
  storeRoom:         boolean;
  servantQuarter:    boolean;
  lawn:              boolean;
  terrace:           boolean;
  balcony:           boolean;
  garage:            boolean;
  // Apartment extras
  floorNumber:       string;
  totalFloors:       string;
  lift:              boolean | null;
  maintenanceCharges:string;
  possessionStatus:  string;
  // Portion extras
  separateEntrance:  boolean | null;
  sepElecMeter:      boolean | null;
  sepGasMeter:       boolean | null;
  // Room extras
  roomType:          string;
  attachedBath:      boolean | null;
  minimumStay:       string;
  availableFrom:     string;
  electricityInc:    boolean | null;
  gasInc:            boolean | null;
  waterInc:          boolean | null;
  familyPref:        string;
  // Farm House extras
  roadAccess:        boolean | null;
  boundaryWall:      boolean | null;
  orchard:           boolean | null;
  tubeWell:          boolean | null;
  waterSource:       string;
  farmArea:          string;
  guestHouse:        boolean | null;
  // Plot extras
  roadWidth:         string;
  devStatus:         string;
  // Agri extras
  landType:          string;
  nehriWater:        boolean | null;
  tubeWellType:      string;
  soilType:          string;
  landLevel:         string;
  currentCrop:       string;
  trees:             string;
  nearbyCanalRiver:  string;
  fardAvailable:     boolean | null;
  registryAvailable: boolean | null;
  mutationAvailable: boolean | null;
  // Farm / Orchard extras
  farmType:          string;
  orchardType:       string;
  numberOfTrees:     string;
  productionStatus:  string;
  // Shop extras
  shopDimensions:    string;
  glassFront:        boolean | null;
  shutter:           boolean | null;
  washroom:          boolean | null;
  storage:           boolean | null;
  // Office extras
  cabins:            string;
  meetingRoom:       boolean | null;
  reception:         boolean | null;
  backupPower:       boolean | null;
  // Building / Plaza extras
  numShops:          string;
  numOffices:        string;
  numApartments:     string;
  occupancyStatus:   string;
  rentalIncome:      string;
  // Warehouse extras
  warehouseHeight:   string;
  truckAccess:       boolean | null;
  electricityLoad:   string;
  // Factory extras
  factoryType:       string;
  machineryIncluded: boolean | null;
  industrialZone:    string;
  // Showroom extras
  ceilingHeight:     string;
  displayArea:       string;
  // Industrial Land extras
  heavyVehicleAccess:boolean | null;
  nocStatus:         string;
  // Project extras
  projectName:       string;
  developer:         string;
  totalUnits:        string;
  startingPrice:     string;
  paymentPlan:       string;
  downPayment:       string;
  installmentPlan:   string;
  possessionDate:    string;
  plotSizes:         string;
  // Step 5
  features:          string[];
  // Step 6
  photos:            string[];
  coverPhotoIndex:   number;
  video:             { uri: string; duration?: number; filename?: string } | null;
  // Step 7
  description:       string;
  keyHighlights:     string;
  ownershipStatus:   string;
  documents:         string[];
  showWhatsApp:      boolean;
  allowCalls:        boolean;
  nearbyPlaces:      string;
  bestTimeToCall:    string;
  installmentsAvailable: boolean;
};

const defaultForm = (): Form => ({
  propertyType: 'House', purpose: 'Sale',
  city: 'Okara', locality: '', society: '', block: '', street: '', landmark: '',
  latitude: null, longitude: null, fullAddress: '', streetAddress: '', placeId: '',
  district: '', tehsil: '', province: '', postalCode: '', country: '',
  locationAccuracy: null, locationSource: '',
  title: '', price: '', isNegotiable: false,
  area: '', areaUnit: 'Marla',
  bedrooms: '', bathrooms: '', floors: '', coveredArea: '', furnishing: 'Unfurnished',
  constructionYear: '', subType: '', parking: '', facing: '',
  isCorner: false, isMainRoad: false, isParkFacing: false,
  roadFront: '', plotDimensions: '',
  drawingRoom: false, diningRoom: false, tvLounge: false, kitchen: false,
  storeRoom: false, servantQuarter: false, lawn: false, terrace: false, balcony: false, garage: false,
  floorNumber: '', totalFloors: '', lift: null, maintenanceCharges: '', possessionStatus: '',
  separateEntrance: null, sepElecMeter: null, sepGasMeter: null,
  roomType: 'Single', attachedBath: null, minimumStay: '', availableFrom: '',
  electricityInc: null, gasInc: null, waterInc: null, familyPref: 'Any',
  roadAccess: null, boundaryWall: null, orchard: null, tubeWell: null,
  waterSource: '', farmArea: '', guestHouse: null,
  roadWidth: '', devStatus: '',
  landType: '', nehriWater: null, tubeWellType: '', soilType: '', landLevel: '',
  currentCrop: '', trees: '', nearbyCanalRiver: '',
  fardAvailable: null, registryAvailable: null, mutationAvailable: null,
  farmType: '', orchardType: '', numberOfTrees: '', productionStatus: '',
  shopDimensions: '', glassFront: null, shutter: null, washroom: null, storage: null,
  cabins: '', meetingRoom: null, reception: null, backupPower: null,
  numShops: '', numOffices: '', numApartments: '', occupancyStatus: '', rentalIncome: '',
  warehouseHeight: '', truckAccess: null, electricityLoad: '',
  factoryType: '', machineryIncluded: null, industrialZone: '',
  ceilingHeight: '', displayArea: '',
  heavyVehicleAccess: null, nocStatus: '',
  projectName: '', developer: '', totalUnits: '', startingPrice: '', paymentPlan: '',
  downPayment: '', installmentPlan: '', possessionDate: '', plotSizes: '',
  features: [],
  photos: [], coverPhotoIndex: 0, video: null,
  description: '', keyHighlights: '',
  ownershipStatus: 'Owner', documents: [],
  showWhatsApp: true, allowCalls: true,
  nearbyPlaces: '', bestTimeToCall: 'Anytime', installmentsAvailable: false,
});

const FORM_STRING_FIELDS: Array<keyof Form> = [
  'propertyType', 'purpose', 'city', 'locality', 'society', 'block', 'street',
  'landmark', 'fullAddress', 'streetAddress', 'placeId', 'district', 'tehsil',
  'province', 'postalCode', 'country', 'locationSource', 'title', 'price',
  'area', 'areaUnit', 'bedrooms', 'bathrooms', 'floors', 'coveredArea',
  'furnishing', 'constructionYear', 'subType', 'parking', 'facing', 'roadFront',
  'plotDimensions', 'floorNumber', 'totalFloors', 'maintenanceCharges',
  'possessionStatus', 'roomType', 'minimumStay', 'availableFrom', 'familyPref',
  'waterSource', 'farmArea', 'roadWidth', 'devStatus', 'landType',
  'tubeWellType', 'soilType', 'landLevel', 'currentCrop', 'trees',
  'nearbyCanalRiver', 'farmType', 'orchardType', 'numberOfTrees',
  'productionStatus', 'shopDimensions', 'cabins', 'numShops', 'numOffices',
  'numApartments', 'occupancyStatus', 'rentalIncome', 'warehouseHeight',
  'electricityLoad', 'factoryType', 'industrialZone', 'ceilingHeight',
  'displayArea', 'nocStatus', 'projectName', 'developer', 'totalUnits',
  'startingPrice', 'paymentPlan', 'downPayment', 'installmentPlan',
  'possessionDate', 'plotSizes', 'description', 'keyHighlights',
  'ownershipStatus', 'nearbyPlaces', 'bestTimeToCall',
];

function isLocalMediaUri(uri: string): boolean {
  return /^(file|content|ph|assets-library|blob|data):/i.test(uri);
}

function formFromListing(listing: UserListing): Form {
  const base = defaultForm();
  const details = listing.propertyDetails && typeof listing.propertyDetails === 'object'
    ? listing.propertyDetails
    : {};
  const hydrated = {
    ...base,
    ...details,
    propertyType: details.propertyType ?? listing.type,
    purpose: details.purpose
      ?? (listing.status.replace(/^For\s+/i, '') || 'Sale'),
    city: details.city ?? listing.city,
    locality: details.locality ?? listing.locality ?? listing.location?.locality ?? '',
    society: typeof details.society === 'string' && details.society.trim()
      ? details.society
      : listing.location?.areaLabel ?? '',
    fullAddress: details.fullAddress ?? listing.fullAddress ?? listing.location?.address ?? '',
    streetAddress: details.streetAddress ?? listing.location?.streetAddress ?? '',
    placeId: details.placeId ?? listing.placeId ?? listing.location?.placeId ?? '',
    district: details.district ?? listing.district ?? listing.location?.district ?? '',
    tehsil: details.tehsil ?? listing.tehsil ?? listing.location?.tehsil ?? '',
    province: details.province ?? listing.location?.province ?? '',
    postalCode: details.postalCode ?? listing.location?.postalCode ?? '',
    country: details.country ?? listing.location?.country ?? '',
    locationAccuracy: details.locationAccuracy ?? listing.locationAccuracy ?? listing.location?.accuracy ?? null,
    locationSource: details.locationSource ?? listing.locationSource ?? listing.location?.source ?? '',
    title: listing.title,
    price: details.price != null ? String(details.price) : String(listing.price ?? ''),
    area: details.area != null ? String(details.area) : String(listing.area ?? ''),
    areaUnit: details.areaUnit ?? listing.areaUnit ?? base.areaUnit,
    bedrooms: details.bedrooms != null ? String(details.bedrooms) : String(listing.bedrooms ?? ''),
    bathrooms: details.bathrooms != null ? String(details.bathrooms) : String(listing.bathrooms ?? ''),
    description: typeof details.description === 'string' ? details.description : listing.description,
    features: Array.isArray(details.features) ? details.features : (listing.features ?? []),
    documents: Array.isArray(details.documents) ? details.documents : (listing.documents ?? []),
    photos: listing.images ?? [],
    coverPhotoIndex: 0,
    video: listing.videoUrl ? { uri: listing.videoUrl, filename: 'Existing video' } : null,
  } as Form;

  const mutable = hydrated as unknown as Record<string, unknown>;
  FORM_STRING_FIELDS.forEach((key) => {
    const value = mutable[key];
    if (value !== null && value !== undefined && typeof value !== 'string' && typeof value !== 'boolean') {
      mutable[key] = String(value);
    }
  });
  mutable.features = Array.isArray(mutable.features) ? mutable.features.filter((item): item is string => typeof item === 'string') : [];
  mutable.documents = Array.isArray(mutable.documents) ? mutable.documents.filter((item): item is string => typeof item === 'string') : [];
  mutable.photos = Array.isArray(mutable.photos) ? mutable.photos.filter((item): item is string => typeof item === 'string') : [];
  return hydrated;
}

function categoryOf(type: string): PropCategory {
  return PROPERTY_TYPES.find((t) => t.key === type)?.category ?? 'residential';
}

function purposesFor(type: string): string[] {
  return PROPERTY_TYPES.find((t) => t.key === type)?.purposes ?? ['Sale', 'Rent'];
}

const SUBMISSION_FIELD_DETAILS = [
  { key: 'photos', label: 'Property photos', section: 'Photos', target: 'media' },
  { key: 'description', label: 'Description', section: 'Basic information', target: 'basic' },
  { key: 'price', label: 'Price or monthly rent', section: 'Price and size', target: 'price' },
  { key: 'area', label: 'Property area', section: 'Price and size', target: 'price' },
  { key: 'city', label: 'City', section: 'Location', target: 'location' },
  { key: 'location', label: 'Exact property pin', section: 'Location', target: 'location' },
] as const;

// ── Main Component ─────────────────────────────────────────────────────────────

export default function ListingWizard() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ purpose?: string; editId?: string }>();
  const editId = String(params.editId ?? '');

  const goBack = useCallback(() => router.replace('/(tabs)'), [router]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [goBack]));

  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);

  const [form, setForm] = useState<Form>(() => {
    const f = defaultForm();
    if (params.purpose === 'rent') f.purpose = 'Rent';
    return f;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [savedAsDraft, setSavedAsDraft] = useState(false);
  const [reviewConsent, setReviewConsent] = useState(false);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [editLoading, setEditLoading] = useState(Boolean(editId));
  const [editingListing, setEditingListing] = useState<UserListing | null>(null);
  const scrollRef = useRef<any>(null);
  const sectionOffsets = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!editId) return;
    const apiId = Number(editId);
    if (!Number.isInteger(apiId)) {
      Alert.alert('Could not edit listing', 'This listing link is invalid.');
      goBack();
      return;
    }
    let mounted = true;
    setEditLoading(true);
    void getUserListingByApiId(apiId)
      .then((listing) => {
        if (!mounted) return;
        if (!listing) {
          Alert.alert('Could not edit listing', 'This listing is no longer available in your account.');
          goBack();
          return;
        }
        setEditingListing(listing);
        setForm(formFromListing(listing));
        setLocationConfirmed(listing.latitude != null && listing.longitude != null);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        Alert.alert('Could not load listing', error instanceof Error ? error.message : 'Please try again.');
        goBack();
      })
      .finally(() => {
        if (mounted) setEditLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [editId, router]);

  const category = categoryOf(form.propertyType);
  const progressStages = [
    { label: 'Property', done: Boolean(form.propertyType && form.purpose) },
    { label: 'Photos', done: form.photos.length > 0 },
    { label: 'Details', done: Boolean(form.title.trim() && form.price.trim() && form.area.trim() && form.description.trim().length >= 20) },
    { label: 'Location', done: Boolean(form.latitude != null && form.longitude != null && locationConfirmed) },
    { label: 'Review', done: reviewConsent },
  ];
  const firstIncompleteStage = progressStages.findIndex((stage) => !stage.done);
  const activeStageIndex = firstIncompleteStage < 0 ? progressStages.length - 1 : firstIncompleteStage;
  const qualityChecks = [
    { label: 'A clear title', complete: form.title.trim().length >= 8, points: 10 },
    { label: 'A useful description', complete: form.description.trim().length >= 80, points: 15 },
    { label: 'Price', complete: Boolean(form.price.trim()), points: 10 },
    { label: 'Area', complete: Boolean(form.area.trim()), points: 10 },
    { label: 'Exact map location', complete: Boolean(form.latitude != null && form.longitude != null && locationConfirmed), points: 20 },
    { label: 'Property photos', complete: form.photos.length >= 3, points: 15 },
    { label: 'Property features', complete: form.features.length > 0, points: 5 },
    { label: 'Property details', complete: Boolean(form.bedrooms || form.floors || form.constructionYear || form.possessionStatus), points: 5 },
    { label: 'Nearby places', complete: Boolean(form.nearbyPlaces.trim()), points: 5 },
    { label: 'Video tour', complete: Boolean(form.video), points: 5 },
  ];
  const qualityScore = qualityChecks.reduce((score, check) => score + (check.complete ? check.points : 0), 0);
  const qualityTip = qualityChecks.find((check) => !check.complete)?.label;
  const update = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const rememberSectionLayout = (section: string) => (event: LayoutChangeEvent) => {
    sectionOffsets.current[section] = event.nativeEvent.layout.y;
  };
  const scrollToSection = (section: string) => {
    const y = sectionOffsets.current[section] ?? 0;
    scrollRef.current?.scrollTo?.({ y: Math.max(0, y - 16), animated: true });
  };

  // ── Validation ──────────────────────────────────────────────────────────────

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!form.city) e.city = 'Select a city';
    if (form.latitude == null || form.longitude == null) {
      e.location = 'Set the exact property pin using search, GPS, the map, or coordinates';
    } else if (!locationConfirmed) {
      e.location = 'Confirm the exact property pin before submitting';
    }
    if (!form.price.trim() || isNaN(Number(form.price.replace(/[^0-9]/g, '')))) e.price = 'Enter a valid price';
    if (!form.area.trim() || isNaN(Number(form.area))) e.area = 'Enter a valid area';
    if (form.photos.length === 0) e.photos = 'Add at least one photo';
    if (form.description.trim().length < 20) e.description = 'Description must be at least 20 characters';
    setErrors(e);
    return e;
  };

  // ── Media pickers ──────────────────────────────────────────────────────────

  const showMediaPermissionRecovery = (canAskAgain: boolean) => {
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    const recovery = getMediaPermissionRecovery(platform, canAskAgain);
    Alert.alert(recovery.title, recovery.message, [
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Open Settings',
        onPress: () => {
          void Linking.openSettings().catch(() => {
            Alert.alert(
              'Settings unavailable',
              'Open device Settings, enable photo access for OG Landmark, then return and try again.',
            );
          });
        },
      },
    ]);
  };

  const pickPhotos = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permission.status !== 'granted') {
          showMediaPermissionRecovery(permission.canAskAgain);
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true, quality: 0.82, selectionLimit: 30,
      });
      if (!result.canceled) update({ photos: [...form.photos, ...result.assets.map((a) => a.uri)].slice(0, 30) });
    } catch {
      Alert.alert(
        'Could not open photo library',
        'Check photo access in Settings and try again. Your current listing photos are unchanged.',
      );
    }
  };

  const pickVideo = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permission.status !== 'granted') {
          showMediaPermissionRecovery(permission.canAskAgain);
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsMultipleSelection: false, videoMaxDuration: 120,
        ...getListingVideoExportOptions(Platform.OS, ImagePicker.VideoExportPreset.H264_1920x1080),
      });
      if (!result.canceled && result.assets[0]) {
        const a = result.assets[0];
        update({ video: { uri: a.uri, duration: a.duration ?? undefined, filename: a.fileName ?? 'video.mp4' } });
      }
    } catch {
      Alert.alert(
        'Could not open media library',
        'Check photo and video access in Settings and try again. Your current listing media is unchanged.',
      );
    }
  };

  // ── Submit ─────────────────────────────────────────────────────────────────

  const submit = async (saveDraft = false) => {
    if (!saveDraft) {
      const validationErrors = validate();
      const issues: Array<{
        key: string;
        label: string;
        section: string;
        target: string;
        reason: string;
      }> = SUBMISSION_FIELD_DETAILS.flatMap((field) => {
        const reason = validationErrors[field.key];
        return reason ? [{ ...field, reason }] : [];
      });
      if (!reviewConsent) {
        issues.push({
          key: 'consent',
          label: 'Accuracy confirmation',
          section: 'Review',
          target: 'consent',
          reason: 'Confirm the details are accurate before submitting.',
        });
      }
      if (issues.length > 0) {
        const message = [
          'Complete these required details before submitting:',
          '',
          ...issues.map((issue) => `• ${issue.label} — ${issue.section}\n  ${issue.reason}`),
          '',
          'Optional details such as features, nearby places, and a video tour can be added later.',
        ].join('\n');
        Alert.alert('Complete your listing', message, [
          { text: 'Review details', onPress: () => scrollToSection(issues[0].target) },
          { text: 'Not now', style: 'cancel' },
        ]);
        return;
      }
    }
    setSubmitting(true);
    try {
      const priceNum = Number(form.price.replace(/[^0-9]/g, ''));
      const localPhotoIndexes = form.photos
        .map((uri, index) => (isLocalMediaUri(uri) ? index : -1))
        .filter((index) => index >= 0);
      let uploadedImages = [...form.photos];
      if (localPhotoIndexes.length > 0) {
        const localUris = localPhotoIndexes.map((index) => form.photos[index]);
        let uploadedLocal: string[];
        try {
          uploadedLocal = await uploadMultipleImages(localUris);
        } catch (error) {
          const reason = error instanceof Error ? error.message.trim() : '';
          throw new Error(
            reason
              ? `Photos could not be uploaded. ${reason} Your selected photos are still in the form; fix the issue and try submitting again.`
              : 'Photos could not be uploaded. Check your connection and try submitting again; your selected photos are still in the form.',
          );
        }
        uploadedImages = [...form.photos];
        localPhotoIndexes.forEach((index, localIndex) => {
          uploadedImages[index] = uploadedLocal[localIndex];
        });
      }
      // The public catalogue uses images[0] as the cover. Preserve the photo
      // selected in Review & Publish instead of silently reverting to the
      // picker order.
      if (uploadedImages.length > 1 && form.coverPhotoIndex > 0) {
        const cover = uploadedImages[form.coverPhotoIndex];
        if (cover) {
          uploadedImages = [cover, ...uploadedImages.filter((_, index) => index !== form.coverPhotoIndex)];
        }
      }
      let uploadedVideoUrl: string | null = form.video?.uri ?? null;
      if (form.video?.uri) {
        if (isLocalMediaUri(form.video.uri)) {
          try { uploadedVideoUrl = (await uploadVideo(form.video.uri, form.video.filename ?? 'video.mp4')).url; }
          catch (error) {
            const reason = error instanceof Error ? error.message.trim() : '';
            throw new Error(
              reason
                ? `Video could not be uploaded. ${reason}`
                : 'Video could not be uploaded. Please try again or remove the video.',
            );
          }
        }
      }
      const location = [form.locality, form.society, form.city].filter(Boolean).join(', ');
      const propertyDetails = Object.fromEntries(
        Object.entries(form).filter(([key]) => key !== 'photos' && key !== 'video'),
      );
      propertyDetails.coverPhotoIndex = 0;
      const district = form.district || (form.city.toLowerCase() === 'depalpur'
        ? 'Okara'
        : form.city);
      const tehsil = form.tehsil || form.city;
      const listing: UserListing = {
        id: `listing_${Date.now()}`,
        apiId: editingListing?.apiId,
        postedBy: editingListing?.postedBy ?? user?.id ?? 'unknown',
        agentName: user?.name ?? '',
        role: 'agent',
        title: form.title || `${form.propertyType} ${form.purpose === 'Rent' ? 'for Rent' : form.purpose === 'Lease' ? 'for Lease' : 'for Sale'} in ${form.city}`,
        type: form.propertyType,
        category,
        status: form.purpose === 'Rent'
          ? 'For Rent'
          : form.purpose === 'Lease' ? 'For Lease' : 'For Sale',
        price: priceNum,
        area: Number(form.area) || 0,
        areaUnit: form.areaUnit,
        city: form.city,
        neighborhood: form.locality,
        bedrooms: Number(form.bedrooms) || 0,
        bathrooms: Number(form.bathrooms) || 0,
        postedAt: new Date().toISOString(),
        listingStatus: saveDraft ? 'Draft' : 'Pending',
        views: 0, saves: 0, leadsCount: 0,
        images: uploadedImages,
        videoUrl: uploadedVideoUrl ?? undefined,
        features: form.features,
        documents: form.documents,
        district,
        locality: form.locality,
        tehsil,
        propertyDetails,
        latitude: form.latitude ?? undefined,
        longitude: form.longitude ?? undefined,
        fullAddress: form.fullAddress,
        placeId: form.placeId || undefined,
        locationAccuracy: form.locationAccuracy ?? undefined,
        locationSource: form.locationSource || undefined,
        location: {
          latitude: form.latitude,
          longitude: form.longitude,
          city: form.city,
          district,
          tehsil,
          locality: form.locality,
          areaLabel: form.society.trim() || undefined,
          address: form.fullAddress || location,
          province: form.province || 'Punjab',
          country: form.country || 'Pakistan',
          postalCode: form.postalCode || undefined,
          streetAddress: form.streetAddress || undefined,
          source: form.locationSource || 'manual',
          accuracy: form.locationAccuracy,
          placeId: form.placeId || null,
        },
        description: [
          form.description,
          form.keyHighlights ? `Key Highlights: ${form.keyHighlights}` : '',
          form.features.length > 0 ? `Features: ${form.features.join(', ')}` : '',
          form.nearbyPlaces ? `Nearby Places: ${form.nearbyPlaces}` : '',
          form.installmentsAvailable ? 'Installments available' : '',
          form.allowCalls ? `Preferred Call Time: ${form.bestTimeToCall}` : '',
          form.ownershipStatus ? `Ownership: ${form.ownershipStatus}` : '',
          form.isNegotiable ? 'Price is negotiable' : '',
          form.documents.length > 0 ? `Documents: ${form.documents.join(', ')}` : '',
        ].filter(Boolean).join('\n\n'),
        // Agri specifics
        ...(category === 'agricultural' && { nehriWater: form.nehriWater, tubeWell: form.tubeWell, soilType: form.soilType, mainCrop: form.currentCrop }),
      };
      if (editingListing) {
        await updateUserListing({ ...editingListing, ...listing });
      } else {
        await addUserListing(listing, saveDraft ? 'draft' : 'submitted');
      }
      setSavedAsDraft(saveDraft);
      setSubmitted(true);
      Alert.alert(
        saveDraft ? 'Draft saved' : editingListing ? 'Listing Updated!' : 'Submitted for review',
        saveDraft
          ? 'Your listing is saved as a draft in My Properties. It is not public.'
          : editingListing
          ? 'Your changes were saved and the listing is back in the review queue.'
          : 'Your property was submitted for admin review. It will not be public until approved.',
        [
          { text: 'My Properties', onPress: () => router.push('/my-properties' as any) },
          { text: 'Done', style: 'cancel' },
        ],
      );
    } catch (error) {
      const message = error instanceof Error && error.message
        ? error.message
        : 'Could not save listing. Please try again.';
      Alert.alert('Could not save listing', message);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Success Screen ─────────────────────────────────────────────────────────

  if (editLoading) {
    return (
      <View style={[s.screen, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
        <ActivityIndicator size="large" color={colors.action} />
        <Text style={[s.successBody, { color: colors.mutedForeground }]}>Loading your listing…</Text>
      </View>
    );
  }

  if (submitted) {
    return (
      <View style={[s.screen, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 32 }]}>
        <NavyGradientSurface style={[s.successIcon, { backgroundColor: colors.selectionBackground, borderColor: colors.selectionBorder + '55' }]}>
          <Feather name="check-circle" size={42} color={colors.primary} />
        </NavyGradientSurface>
        <Text style={[s.successTitle, { color: colors.foreground }]}>
          {savedAsDraft ? 'Draft saved' : editingListing ? 'Listing updated' : 'Submitted for review'}
        </Text>
        <Text style={[s.successBody, { color: colors.mutedForeground }]}>
          {savedAsDraft
            ? 'Your listing is saved privately in My Properties. Continue editing it whenever you are ready.'
            : editingListing
            ? 'Your changes were saved and the listing is back in the review queue.'
            : "Our team will review your listing before it goes live. You'll be notified once it's approved."}
        </Text>
        <View style={[s.reviewBadge, { backgroundColor: colors.accent, borderColor: colors.border }]}>
          <Feather name="clock" size={13} color={colors.accentForeground} />
          <Text style={[s.reviewText, { color: colors.accentForeground }]}>{savedAsDraft ? 'PRIVATE DRAFT' : 'PENDING REVIEW'}</Text>
        </View>
        <AnimatedPressable onPress={() => router.push('/my-properties' as any)} style={[s.successBtn, { ...glassControlStyle(colors, 'action'), marginTop: 24 }]}>
          <Text style={[s.successBtnText, { color: colors.actionForeground }]}>View My Listings</Text>
          <Feather name="arrow-right" size={16} color={colors.actionForeground} />
        </AnimatedPressable>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Back to Home"
          onPress={() => router.push('/(tabs)/' as any)}
          style={[s.successSecondaryBtn, glassControlStyle(colors, 'secondary'), { marginTop: 12 }]}
        >
          <Feather name="home" size={15} color={colors.foreground} />
          <Text style={[s.successBtnText, { color: colors.foreground }]}>Back to Home</Text>
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View pointerEvents="none" style={[s.topGlow, { backgroundColor: colors.selectionBackground }]} />
      {/* ── Fixed header ─────────────────────────────────────────────────── */}
      <View style={[s.header, { backgroundColor: 'transparent', paddingTop: topInset + 8, borderBottomColor: colors.border }]}>
        <Pressable testID="post-ad-back" onPress={goBack} hitSlop={12} style={[s.backBtn, glassControlStyle(colors, 'secondary')]}>
          <Feather name="arrow-left" size={18} color={colors.foreground} />
        </Pressable>
        <Text style={[s.headerTitle, { color: colors.foreground }]}>{editingListing ? 'Edit your ad' : 'Post an ad'}</Text>
        <Pressable
          testID="post-ad-help"
          accessibilityRole="button"
          accessibilityLabel="Post an ad help"
          onPress={() => Alert.alert('Posting your property', 'Add real property details, photos and an exact map pin. New listings are reviewed by OG Landmark before they appear publicly.')}
          hitSlop={12}
          style={[s.helpBtn, glassControlStyle(colors, 'secondary')]}
        >
          <Feather name="help-circle" size={18} color={colors.foreground} />
        </Pressable>
      </View>

      {/* ── Single-page form ──────────────────────────────────────────────── */}
      <KeyboardAwareScrollViewCompat
        ref={scrollRef}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 112 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={28}
      >
        <NavyGradientSurface style={[s.listingHeroCard, { backgroundColor: colors.marketplaceNavy, borderColor: colors.marketplaceGold + '55' }]}>
          <Text style={[s.listingHeroTitle, { color: colors.marketplaceSurface }]}>List your property in minutes</Text>
          <Text style={[s.listingHeroSubtitle, { color: colors.marketplaceSurface }]}>
            Reach buyers and tenants looking for a property like yours.
          </Text>
          <View style={s.heroSegments} accessibilityLabel={`Step ${activeStageIndex + 1} of 5`}>
            {progressStages.map((stage, index) => (
              <View
                key={stage.label}
                style={[
                  s.heroSegment,
                  { backgroundColor: index <= activeStageIndex ? colors.marketplaceGold : colors.marketplaceSurface + '45' },
                ]}
              />
            ))}
          </View>
          <Text style={[s.listingHeroFootnote, { color: colors.marketplaceSurface }]}>
            Step {activeStageIndex + 1} of 5 · {progressStages[activeStageIndex].label}
          </Text>
        </NavyGradientSurface>

        <View style={[s.qualityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={s.qualityHeader}>
            <Text style={[s.qualityTitle, { color: colors.foreground }]}>Ad quality score</Text>
            <Text style={[s.qualityValue, { color: colors.action }]}>{qualityScore}%</Text>
          </View>
          <View style={[s.qualityTrack, { backgroundColor: colors.secondary }]}>
            <View style={[s.qualityFill, { width: `${qualityScore}%`, backgroundColor: colors.action }]} />
          </View>
          <Text style={[s.qualityHint, { color: colors.mutedForeground }]}>
            {qualityTip ? `Add ${qualityTip.toLowerCase()} to strengthen your ad.` : 'Your ad has the key details buyers look for.'}
          </Text>
        </View>

        {Object.keys(errors).length > 0 && (
        <NavyGradientSurface style={[s.validationBanner, { backgroundColor: '#001F3F12' }]}>
            <Feather name="alert-circle" size={16} color="#001F3F" />
            <Text style={[s.validationText, { color: '#001F3F' }]}>
              Please review the highlighted required fields before submitting.
            </Text>
          </NavyGradientSurface>
        )}

        <TransactionToggle form={form} update={update} colors={colors} />

        <View style={s.formSection}>
          <StepType form={form} update={update} colors={colors} />
        </View>
        <View style={s.formSection} onLayout={rememberSectionLayout('media')}>
          <StepMedia form={form} update={update} colors={colors} errors={errors} pickPhotos={pickPhotos} pickVideo={pickVideo} />
        </View>
        <View style={s.formSection} onLayout={rememberSectionLayout('basic')}>
          <StepBasic form={form} update={update} colors={colors} errors={errors} />
        </View>
        <View style={s.formSection} onLayout={rememberSectionLayout('price')}>
          <StepPriceSize form={form} update={update} colors={colors} errors={errors} category={category} />
        </View>
        <View style={s.formSection}>
          <StepCommonChoices form={form} update={update} colors={colors} />
        </View>
        <SwitchChoice
          label="Price is negotiable"
          hint="Show buyers your asking price is flexible."
          value={form.isNegotiable}
          onChange={(value: boolean) => update({ isNegotiable: value })}
          colors={colors}
        />
        <SwitchChoice
          label="Installments available"
          hint="Let buyers know if you can discuss a payment plan."
          value={form.installmentsAvailable}
          onChange={(value: boolean) => update({ installmentsAvailable: value })}
          colors={colors}
        />
        <View style={s.formSection}>
          <StepFeatures form={form} update={update} colors={colors} category={category} />
        </View>
        <View style={s.formSection}>
          <StepSpecific form={form} update={update} colors={colors} category={category} />
        </View>
        <View style={s.formSection} onLayout={rememberSectionLayout('location')}>
          <StepLocation
            form={form}
            update={update}
            colors={colors}
            errors={errors}
            onConfirmationChange={setLocationConfirmed}
          />
        </View>
        <View style={s.formSection}>
          <StepDocs form={form} update={update} colors={colors} user={user} category={category} />
        </View>

        <View style={s.formSection}>
          <StepPreview form={form} colors={colors} category={category} />
        </View>
        <Pressable
          testID="listing-review-consent"
          onLayout={rememberSectionLayout('consent')}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: reviewConsent }}
          onPress={() => setReviewConsent((value) => !value)}
          style={[s.consentRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[s.consentCheck, { backgroundColor: reviewConsent ? colors.marketplaceBlue : colors.card, borderColor: reviewConsent ? colors.marketplaceBlue : colors.border }]}>
            {reviewConsent && <Feather name="check" size={12} color={colors.actionForeground} />}
          </View>
          <Text style={[s.consentText, { color: colors.mutedForeground }]}>
            I confirm these details are accurate and understand my listing will be reviewed before it appears publicly.
          </Text>
        </Pressable>

      </KeyboardAwareScrollViewCompat>
      <View style={[s.stickyActions, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 34 : 10) }]}>
        <Pressable
          testID="save-listing-draft"
          accessibilityRole="button"
          disabled={submitting}
          onPress={() => editingListing ? submit(false) : submit(true)}
          style={({ pressed }) => [s.draftButton, { borderColor: colors.border, backgroundColor: colors.card, opacity: submitting ? 0.6 : pressed ? 0.75 : 1 }]}
        >
          <Feather name="save" size={15} color={colors.foreground} />
          <Text style={[s.draftButtonText, { color: colors.foreground }]}>{editingListing ? 'Save changes' : 'Save draft'}</Text>
        </Pressable>
        <AnimatedPressable
          testID="submit-listing-review"
          accessibilityRole="button"
          onPress={submitting ? undefined : () => submit(false)}
          style={[s.stickySubmit, { backgroundColor: colors.action, opacity: submitting ? 0.65 : 1 }]}
        >
          {submitting ? <ActivityIndicator size="small" color={colors.actionForeground} /> : <Feather name="send" size={15} color={colors.actionForeground} />}
          <Text style={[s.stickySubmitText, { color: colors.actionForeground }]}>
            {submitting ? 'Saving…' : editingListing ? 'Save & resubmit for review' : 'Submit for review'}
          </Text>
        </AnimatedPressable>
      </View>
    </View>
  );
}

// ── Property type ─────────────────────────────────────────────────────────────

function TransactionToggle({ form, update, colors }: { form: Form; update: (p: Partial<Form>) => void; colors: any }) {
  const setPurpose = (purpose: 'Sale' | 'Rent') => {
    if (purpose === 'Rent' && !purposesFor(form.propertyType).includes('Rent')) {
      update({ propertyType: 'House', purpose });
      return;
    }
    update({ purpose });
  };

  return (
    <View style={s.transactionToggle}>
      <SectionHeading title="I want to" colors={colors} />
      <View style={[s.transactionToggleTrack, { backgroundColor: colors.selectionBackground }]}>
        {([
          { value: 'Sale' as const, label: 'Sell' },
          { value: 'Rent' as const, label: 'Rent' },
        ]).map((option) => {
          const active = form.purpose === option.value;
          const optionStyle = [
            s.transactionToggleOption,
            active
              ? { backgroundColor: colors.marketplaceNavy, borderColor: colors.marketplaceNavy }
              : { backgroundColor: 'transparent', borderColor: 'transparent' },
          ];
          const label = (
            <Text style={[s.transactionToggleText, { color: active ? colors.actionForeground : colors.mutedForeground }]}>
              {option.label}
            </Text>
          );
          const accessibilityProps = {
            accessibilityRole: 'button' as const,
            accessibilityState: { selected: active },
            accessibilityLabel: `List property for ${option.label}`,
            onPress: () => setPurpose(option.value),
          };
          return active ? (
            <NavyGradientPressable
              key={option.value}
              {...accessibilityProps}
              style={optionStyle}
              gradientDirection="horizontal"
              activeOpacity={0.86}
            >
              {label}
            </NavyGradientPressable>
          ) : (
            <Pressable key={option.value} {...accessibilityProps} style={optionStyle}>
              {label}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function PropertyTypeIcon({ type, colors, size = 24 }: { type: string; colors: any; size?: number }) {
  const direction = type === 'Upper Portion' ? 'up' : type === 'Lower Portion' ? 'down' : null;
  const icon = PROPERTY_TYPES.find((option) => option.key === type)?.icon ?? 'home';

  if (!direction) {
    return <Feather name={icon} size={size} color={colors.action} />;
  }

  return (
    <View style={s.portionIllustration} accessible={false}>
      <Feather name={icon} size={size} color={colors.action} />
      <NavyGradientSurface
        style={[
          s.portionDirectionBadge,
          direction === 'up' ? s.portionDirectionBadgeUp : s.portionDirectionBadgeDown,
          { backgroundColor: colors.gold, borderColor: colors.surfaceRaised },
        ]}
      >
        <Feather name={direction === 'up' ? 'arrow-up' : 'arrow-down'} size={8} color={colors.action} />
      </NavyGradientSurface>
    </View>
  );
}

function StepType({ form, update, colors }: { form: Form; update: (p: Partial<Form>) => void; colors: any }) {
  const [activeGroup, setActiveGroup] = useState<PropCategory>(categoryOf(form.propertyType));
  const [showMoreTypes, setShowMoreTypes] = useState<boolean | null>(null);
  const isPrimaryType = PRIMARY_TYPE_TILES.some((tile) => tile.key === form.propertyType);
  const showAllTypes = showMoreTypes ?? !isPrimaryType;
  const typesInGroup = PROPERTY_TYPES.filter((t) => t.category === activeGroup);

  useEffect(() => {
    setActiveGroup(categoryOf(form.propertyType));
  }, [form.propertyType]);

  const handleTypeSelect = (key: string) => {
    const purposes = purposesFor(key);
    const newPurpose = purposes.includes(form.purpose) ? form.purpose : purposes[0];
    update({ propertyType: key, purpose: newPurpose });
  };

  return (
    <AnimatedReveal>
      <SectionHeading title="Property type" colors={colors} />
      <View style={s.primaryTypeGrid}>
        {PRIMARY_TYPE_TILES.map((tile) => {
          const typeCategory = categoryOf(form.propertyType);
          const active = tile.key === form.propertyType
            || (tile.label === 'Plot' && typeCategory === 'plot')
            || (tile.label === 'Commercial' && typeCategory === 'commercial');
          const typeKey = tile.key;
          return (
            <Pressable
              key={tile.key}
              onPress={() => handleTypeSelect(typeKey)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${tile.label} property type`}
              style={[
                s.primaryTypeTile,
                { backgroundColor: active ? colors.action : colors.card, borderColor: active ? colors.action : colors.border },
              ]}
            >
              <Feather name={tile.icon} size={19} color={active ? colors.actionForeground : colors.foreground} />
              <Text style={[s.primaryTypeLabel, { color: active ? colors.actionForeground : colors.foreground }]}>{tile.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showAllTypes }}
        onPress={() => setShowMoreTypes(!showAllTypes)}
        style={s.moreTypesButton}
      >
        <Text style={[s.moreTypesText, { color: colors.action }]}>{showAllTypes ? 'Fewer property types' : 'More property types'}</Text>
        <Feather name={showAllTypes ? 'chevron-up' : 'chevron-down'} size={15} color={colors.action} />
      </Pressable>

      {!showAllTypes && !isPrimaryType && (
        <View style={[s.currentTypeChip, { backgroundColor: colors.selectionBackground, borderColor: colors.selectionBorder }]}>
          <PropertyTypeIcon type={form.propertyType} colors={colors} size={15} />
          <Text style={[s.currentTypeText, { color: colors.selectionForeground }]} numberOfLines={1}>{form.propertyType}</Text>
        </View>
      )}

      {showAllTypes && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.typeGroupTabs}>
            {TYPE_GROUPS.map((group) => {
              const active = group.category === activeGroup;
              return (
                <Pressable
                  key={group.category}
                  onPress={() => setActiveGroup(group.category)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${group.label} property types`}
                  style={[
                    s.groupTab,
                    { backgroundColor: active ? colors.selectionBackground : colors.card, borderColor: active ? colors.selectionBorder : colors.border },
                  ]}
                >
                  <Feather name={group.icon} size={13} color={active ? colors.action : colors.mutedForeground} />
                  <Text style={[s.groupTabText, { color: active ? colors.selectionForeground : colors.foreground }]}>{group.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={s.typeGrid}>
            {typesInGroup.filter((type) => !PRIMARY_TYPE_TILES.some((tile) => tile.key === type.key)).map((type) => {
              const selected = form.propertyType === type.key;
              return (
                <Pressable
                  key={type.key}
                  onPress={() => handleTypeSelect(type.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={type.label}
                  style={[
                    s.typeCard,
                    { backgroundColor: selected ? colors.selectionBackground : colors.card, borderColor: selected ? colors.selectionBorder : colors.border },
                  ]}
                >
                  <PropertyTypeIcon type={type.key} colors={colors} size={16} />
                  <Text style={[s.typeLabel, { color: selected ? colors.selectionForeground : colors.foreground }]}>{type.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {/* Info hint */}
      <View style={[s.hintBox, { backgroundColor: colors.secondary }]}>
        <Feather name="info" size={12} color={colors.mutedForeground} />
        <Text style={[s.hintText, { color: colors.mutedForeground }]}>
          The fields shown in the next steps will be tailored to your property type.
        </Text>
      </View>
    </AnimatedReveal>
  );
}

// ── Location ───────────────────────────────────────────────────────────────────

function StepLocation({ form, update, colors, errors, onConfirmationChange }: any) {
  const [mapOpen, setMapOpen] = useState(false);

  return (
    <AnimatedReveal>
      <SectionHeading title="Location" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>Pin the exact property location so interested buyers can find it easily.</Text>

      <Label colors={colors}>City *</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
        {CITIES.map((c) => (
          <Pressable key={c} onPress={() => {
            update({
              city: c,
              locality: '',
              // A pin from another city would be misleading. Recenter the map
              // on the newly selected city and let the user choose a new pin.
              latitude: null,
              longitude: null,
              fullAddress: '',
              streetAddress: '',
              placeId: '',
              district: '',
              tehsil: '',
              province: '',
              postalCode: '',
              country: '',
              locationAccuracy: null,
              locationSource: '',
            });
            onConfirmationChange?.(false);
            setMapOpen(true);
          }}
              style={[s.chip, glassControlStyle(colors, form.city === c ? 'selected' : 'secondary'), { borderWidth: form.city === c ? 1.5 : 1 }]}>
             <Text style={[s.chipText, { color: form.city === c ? colors.selectionForeground : colors.foreground, fontWeight: form.city === c ? '600' : '400' }]}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {errors.city ? <Text style={s.errorText}>{errors.city}</Text> : null}

      <LocationPicker
        latitude={form.latitude} longitude={form.longitude}
        address={form.fullAddress}
        city={form.city}
        locality={form.locality}
        onChange={(lat, lng, addr) => update({ latitude: lat, longitude: lng, fullAddress: addr ?? form.fullAddress })}
        onLocationChange={(loc) => update({
          latitude: loc.latitude,
          longitude: loc.longitude,
          fullAddress: loc.fullAddress,
           streetAddress: loc.streetAddress ?? '',
          placeId: loc.placeId ?? '',
           district: loc.district ?? '',
           tehsil: loc.tehsil ?? '',
           province: loc.province ?? '',
           postalCode: loc.postalCode ?? '',
           country: loc.country ?? '',
          locationAccuracy: loc.accuracy ?? null,
          locationSource: loc.locationSource,
          ...(loc.city && { city: loc.city }),
          ...(loc.locality && { locality: loc.locality }),
        })}
        onClear={() => update({
          latitude: null,
          longitude: null,
          fullAddress: '',
           streetAddress: '',
          placeId: '',
           district: '',
           tehsil: '',
           province: '',
           postalCode: '',
           country: '',
          locationAccuracy: null,
          locationSource: '',
        })}
        colors={colors}
        requireConfirm
        onConfirmationChange={onConfirmationChange}
        errorMessage={errors.location}
         fullScreen
         visible={mapOpen}
         onOpen={() => setMapOpen(true)}
         onClose={() => setMapOpen(false)}
         onDone={() => {
           setMapOpen(false);
           onConfirmationChange?.(true);
         }}
      />
      {typeof form.latitude === 'number' && typeof form.longitude === 'number' && (
        <View style={s.pinnedMapSection}>
          <View style={s.pinnedMapHeading}>
            <Feather name="map" size={14} color={colors.action} />
            <Text style={[s.pinnedMapHeadingText, { color: colors.foreground }]}>Map pinned location</Text>
          </View>
          <PinnedMapCard
            latitude={form.latitude}
            longitude={form.longitude}
            address={form.fullAddress}
            city={form.city}
            locality={form.locality}
            district={form.district}
            colors={colors}
          />
          <WizField
            label="Area, society or road"
            optional
            placeholder="e.g. Canal View Society, Model Town or GT Road"
            value={form.society}
            onChangeText={(society: string) => update({ society })}
            colors={colors}
            autoCapitalize="words"
            maxLength={120}
          />
        </View>
      )}
      {(form.fullAddress || form.district || form.tehsil) && (
        <View style={[s.locationSummary, { backgroundColor: colors.secondary }]}>
          <View style={s.locationSummaryHeader}>
            <Feather name="check-circle" size={14} color={colors.action} />
            <Text style={[s.locationSummaryTitle, { color: colors.foreground }]}>Auto-filled location details</Text>
          </View>
          {form.fullAddress ? (
            <Text style={[s.locationSummaryAddress, { color: colors.mutedForeground }]} numberOfLines={3}>
              {form.fullAddress}
            </Text>
          ) : null}
          <View style={s.locationSummaryGrid}>
            {[
              ['City', form.city],
              ['District', form.district],
              ['Tehsil', form.tehsil],
              ['Area', form.locality],
            ].filter(([, value]) => Boolean(value)).map(([label, value]) => (
              <View key={label} style={s.locationSummaryItem}>
                <Text style={[s.locationSummaryLabel, { color: colors.mutedForeground }]}>{label}</Text>
                <Text style={[s.locationSummaryValue, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
              </View>
            ))}
          </View>
          <Text style={[s.locationSummaryHint, { color: colors.mutedForeground }]}>
            These details came from your exact map pin. You can still edit the fields above.
          </Text>
        </View>
      )}
      <Label colors={colors}>Nearby places</Label>
      <View style={s.featureGrid}>
        {NEARBY_PLACE_OPTIONS.map((place) => {
          const selected = form.nearbyPlaces.split(',').map((item: string) => item.trim()).includes(place);
          return (
            <Pressable
              key={place}
              onPress={() => {
                const places = form.nearbyPlaces.split(',').map((item: string) => item.trim()).filter(Boolean);
                update({ nearbyPlaces: selected ? places.filter((item: string) => item !== place).join(', ') : [...places, place].join(', ') });
              }}
              style={[s.featureChip, glassControlStyle(colors, selected ? 'selected' : 'secondary'), { borderWidth: selected ? 1.5 : 1 }]}
            >
              {selected && <Feather name="check" size={11} color={colors.selectionForeground} />}
              <Text style={[s.featureText, { color: selected ? colors.selectionForeground : colors.foreground }]}>{place}</Text>
            </Pressable>
          );
        })}
      </View>
      <WizField
        label="Nearby places"
        placeholder="Add another nearby place"
        value={form.nearbyPlaces}
        onChangeText={(value: string) => update({ nearbyPlaces: value })}
        colors={colors}
        optional
      />
    </AnimatedReveal>
  );
}

// ── Basic information ──────────────────────────────────────────────────────────

function StepBasic({ form, update, colors, errors }: any) {
  return (
    <AnimatedReveal>
      <SectionHeading title="Basic information" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>A clear title and description help buyers and tenants find you.</Text>

      <WizField label="Listing Title" optional
        placeholder={`Add a title for your ${form.propertyType.toLowerCase()}`}
        value={form.title} onChangeText={(v: string) => update({ title: v })} colors={colors} />

      <Label colors={colors}>Description *</Label>
      <View style={[s.textAreaWrap, { borderColor: errors.description ? colors.action : colors.border, backgroundColor: colors.card }]}>
        <TextInput
          value={form.description}
          onChangeText={(v) => update({ description: v })}
          placeholder="Describe the property, its condition, and what makes it special."
          placeholderTextColor={colors.mutedForeground}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          style={[s.textArea, { color: colors.foreground }]}
          maxLength={2000}
        />
        <Text style={[s.charCount, { color: colors.mutedForeground }]}>{form.description.length}/2000</Text>
      </View>
      {errors.description ? <Text style={s.errorText}>{errors.description}</Text> : null}
      <WizField label="Key highlights" optional
        placeholder="Add distinctive details buyers should notice"
        value={form.keyHighlights} onChangeText={(v: string) => update({ keyHighlights: v })} colors={colors} multiline />
      {(form.propertyType === 'House' || form.propertyType === 'Villa' || form.propertyType === 'Apartment') && (
        <>
          <Label colors={colors}>Property style</Label>
          <ChipRow
            options={form.propertyType === 'Apartment' ? ['Studio', 'Flat', 'Penthouse'] : ['Villa', 'Bungalow', 'Townhouse']}
            selected={form.subType}
            onSelect={(value: string) => update({ subType: value })}
            colors={colors}
          />
        </>
      )}
    </AnimatedReveal>
  );
}

function StepPriceSize({ form, update, colors, errors }: any) {
  const type = form.propertyType as string;
  const isResidential = ['House', 'Villa', 'Apartment', 'Upper Portion', 'Lower Portion', 'Farm House'].includes(type);
  const isApartment = type === 'Apartment';
  const usesRooms = ['House', 'Villa', 'Apartment', 'Upper Portion', 'Lower Portion', 'Farm House'].includes(type);
  const usesFacing = ['House', 'Villa', 'Apartment', 'Upper Portion', 'Lower Portion', 'Residential Plot', 'Commercial Plot'].includes(type);
  const priceLabel = form.purpose === 'Rent'
    ? 'Monthly rent (PKR)'
    : form.purpose === 'Lease' ? 'Lease price (PKR)' : 'Price (PKR)';

  return (
    <AnimatedReveal>
      <SectionHeading title="Price and size" colors={colors} />
      <WizField
        label={priceLabel}
        placeholder="Enter your asking price"
        keyboardType="numeric"
        value={form.price}
        onChangeText={(value: string) => update({ price: value })}
        colors={colors}
        error={errors.price}
      />
      <View style={s.priceAreaRow}>
        <View style={{ flex: 1 }}>
          <WizField
            label="Area"
            placeholder="Property area"
            keyboardType="numeric"
            value={form.area}
            onChangeText={(value: string) => update({ area: value })}
            colors={colors}
            error={errors.area}
          />
        </View>
        <View style={s.areaUnitField}>
          <Text style={[s.fieldCaption, { color: colors.mutedForeground }]}>Unit</Text>
          <View style={[s.areaUnitSelect, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {AREA_UNITS.map((unit) => (
              <Pressable
                key={unit}
                onPress={() => update({ areaUnit: unit })}
                accessibilityRole="button"
                accessibilityState={{ selected: form.areaUnit === unit }}
                style={[
                  s.areaUnitOption,
                  form.areaUnit === unit && { backgroundColor: colors.selectionBackground },
                ]}
              >
                <Text style={[s.unitText, { color: form.areaUnit === unit ? colors.selectionForeground : colors.mutedForeground }]}>
                  {unit}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      {usesRooms && (
        <Row2>
          <WizField label="Bedrooms" placeholder="e.g. 4" keyboardType="numeric" value={form.bedrooms} onChangeText={(value: string) => update({ bedrooms: value })} colors={colors} />
          <WizField label="Bathrooms" placeholder="e.g. 3" keyboardType="numeric" value={form.bathrooms} onChangeText={(value: string) => update({ bathrooms: value })} colors={colors} />
        </Row2>
      )}
      {isApartment ? (
        <Row2>
          <WizField label="Year built" placeholder="e.g. 2020" keyboardType="numeric" value={form.constructionYear} onChangeText={(value: string) => update({ constructionYear: value })} colors={colors} />
          <WizField label="Building floors" placeholder="e.g. 10" keyboardType="numeric" value={form.totalFloors} onChangeText={(value: string) => update({ totalFloors: value })} colors={colors} />
        </Row2>
      ) : isResidential ? (
        <Row2>
          <WizField label="Year built" placeholder="e.g. 2018" keyboardType="numeric" value={form.constructionYear} onChangeText={(value: string) => update({ constructionYear: value })} colors={colors} />
          <WizField label="Floors" placeholder="e.g. 2" keyboardType="numeric" value={form.floors} onChangeText={(value: string) => update({ floors: value })} colors={colors} />
        </Row2>
      ) : null}
      {usesFacing && (
        <>
          <Label colors={colors}>Facing</Label>
          <ChipRow options={FACING_OPTS} selected={form.facing} onSelect={(value: string) => update({ facing: value })} colors={colors} />
        </>
      )}
    </AnimatedReveal>
  );
}

function StepCommonChoices({ form, update, colors }: any) {
  const propertyType = form.propertyType as string;
  const supportsFurnishing = ['House', 'Villa', 'Apartment', 'Upper Portion', 'Lower Portion', 'Farm House', 'Office'].includes(propertyType);
  const supportsPossession = ['House', 'Villa', 'Apartment', 'Shop'].includes(propertyType);
  const furnishingOptions = [
    { label: 'Unfurnished', value: 'Unfurnished' },
    { label: 'Semi', value: 'Semi-Furnished' },
    { label: 'Furnished', value: 'Furnished' },
  ];
  const possessionOptions = [
    { label: 'Ready to move', value: 'Ready to move' },
    { label: 'Under construction', value: 'Under Construction' },
  ];
  const currentPossession = form.possessionStatus === 'Ready' ? 'Ready to move'
    : form.possessionStatus === 'Under Construction' ? 'Under construction'
      : form.possessionStatus;

  return (
    <>
      {supportsFurnishing && (
        <View style={s.choiceSection}>
          <SectionHeading title="Furnishing" colors={colors} />
          <View style={s.choiceChips}>
            {furnishingOptions.map((option) => {
              const selected = form.furnishing === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => update({ furnishing: option.value })}
                  style={[
                    s.choiceChip,
                    { backgroundColor: selected ? colors.action : colors.card, borderColor: selected ? colors.action : colors.border },
                  ]}
                >
                  <Text style={[s.choiceChipText, { color: selected ? colors.actionForeground : colors.foreground }]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {supportsPossession && (
        <View style={s.choiceSection}>
          <SectionHeading title="Possession" colors={colors} />
          <View style={s.choiceChips}>
            {possessionOptions.map((option) => {
              const selected = currentPossession === option.label;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => update({ possessionStatus: option.value })}
                  style={[
                    s.choiceChip,
                    { backgroundColor: selected ? colors.action : colors.card, borderColor: selected ? colors.action : colors.border },
                  ]}
                >
                  <Text style={[s.choiceChipText, { color: selected ? colors.actionForeground : colors.foreground }]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </>
  );
}
// ── Type-specific details ──────────────────────────────────────────────────────

function StepSpecific({ form, update, colors, category }: any) {
  const type = form.propertyType;

  return (
    <AnimatedReveal>
      <SectionHeading title="More property details" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>Optional details specific to this {type}.</Text>

      {/* ── House / Villa ─────────────────────────────────────── */}
      {(type === 'House' || type === 'Villa') && (
        <HouseFields form={form} update={update} colors={colors} />
      )}

      {/* ── Apartment / Flat ─────────────────────────────────── */}
      {type === 'Apartment' && (
        <ApartmentFields form={form} update={update} colors={colors} />
      )}

      {/* ── Upper / Lower Portion ─────────────────────────────── */}
      {(type === 'Upper Portion' || type === 'Lower Portion') && (
        <PortionFields form={form} update={update} colors={colors} />
      )}

      {/* ── Room ──────────────────────────────────────────────── */}
      {type === 'Room' && (
        <RoomFields form={form} update={update} colors={colors} />
      )}

      {/* ── Farm House ───────────────────────────────────────── */}
      {type === 'Farm House' && (
        <FarmHouseFields form={form} update={update} colors={colors} />
      )}

      {/* ── Residential / Commercial Plot ─────────────────────── */}
      {(type === 'Residential Plot' || type === 'Commercial Plot') && (
        <PlotFields form={form} update={update} colors={colors} />
      )}

      {/* ── Agricultural Land ─────────────────────────────────── */}
      {type === 'Agricultural Land' && (
        <AgriFields form={form} update={update} colors={colors} />
      )}

      {/* ── Farm / Orchard ───────────────────────────────────── */}
      {type === 'Farm / Orchard' && (
        <FarmOrchardFields form={form} update={update} colors={colors} />
      )}

      {/* ── Shop ─────────────────────────────────────────────── */}
      {type === 'Shop' && (
        <ShopFields form={form} update={update} colors={colors} />
      )}

      {/* ── Office ───────────────────────────────────────────── */}
      {type === 'Office' && (
        <OfficeFields form={form} update={update} colors={colors} />
      )}

      {/* ── Building / Plaza ─────────────────────────────────── */}
      {type === 'Building / Plaza' && (
        <BuildingFields form={form} update={update} colors={colors} />
      )}

      {/* ── Warehouse ────────────────────────────────────────── */}
      {type === 'Warehouse' && (
        <WarehouseFields form={form} update={update} colors={colors} />
      )}

      {/* ── Factory ──────────────────────────────────────────── */}
      {type === 'Factory' && (
        <FactoryFields form={form} update={update} colors={colors} />
      )}

      {/* ── Showroom ─────────────────────────────────────────── */}
      {type === 'Showroom' && (
        <ShowroomFields form={form} update={update} colors={colors} />
      )}

      {/* ── Industrial Land ──────────────────────────────────── */}
      {type === 'Industrial Land' && (
        <IndustrialLandFields form={form} update={update} colors={colors} />
      )}

      {/* ── Housing Society ──────────────────────────────────── */}
      {type === 'Housing Society' && (
        <ProjectFields form={form} update={update} colors={colors} />
      )}

      {/* ── Apartment / Villa Project ─────────────────────────── */}
      {type === 'Apartment Project' && (
        <AptProjectFields form={form} update={update} colors={colors} />
      )}
    </AnimatedReveal>
  );
}

// ── Type-specific sub-forms ────────────────────────────────────────────────────

function HouseFields({ form, update, colors }: any) {
  return (
    <>
      <WizField label="Parking spaces" placeholder="e.g. 1" keyboardType="numeric" value={form.parking} onChangeText={(v: string) => update({ parking: v })} colors={colors} />
      <Row2>
        <WizField label="Covered Area" placeholder="e.g. 8 Marla" value={form.coveredArea} onChangeText={(v: string) => update({ coveredArea: v })} colors={colors} />
        <WizField label="Plot Dimensions" placeholder="e.g. 40×60 ft" value={form.plotDimensions} onChangeText={(v: string) => update({ plotDimensions: v })} colors={colors} />
      </Row2>
      <WizField label="Road Front" placeholder="e.g. 40 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
      <Label colors={colors}>Property Attributes</Label>
      <BoolGrid items={[
        { key: 'isCorner', label: 'Corner' }, { key: 'isMainRoad', label: 'Main Road' },
        { key: 'drawingRoom', label: 'Drawing Room' }, { key: 'diningRoom', label: 'Dining Room' },
        { key: 'tvLounge', label: 'TV Lounge' }, { key: 'kitchen', label: 'Kitchen' },
        { key: 'storeRoom', label: 'Store Room' }, { key: 'servantQuarter', label: 'Servant Quarter' },
        { key: 'lawn', label: 'Lawn / Garden' }, { key: 'terrace', label: 'Terrace' },
        { key: 'balcony', label: 'Balcony' }, { key: 'garage', label: 'Garage' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function ApartmentFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Floor Number" placeholder="e.g. 3" keyboardType="numeric" value={form.floorNumber} onChangeText={(v: string) => update({ floorNumber: v })} colors={colors} />
        <WizField label="Covered Area" placeholder="e.g. 1,200 sq ft" value={form.coveredArea} onChangeText={(v: string) => update({ coveredArea: v })} colors={colors} />
      </Row2>
      <WizField label="Maintenance Charges" placeholder="e.g. PKR 3,000 / month" value={form.maintenanceCharges} onChangeText={(v: string) => update({ maintenanceCharges: v })} colors={colors} />
      <Label colors={colors}>Amenities</Label>
      <BoolGrid items={[
        { key: 'isCorner', label: 'Corner Unit' }, { key: 'balcony', label: 'Balcony' },
        { key: 'parking', label: 'Parking' }, { key: 'lift', label: 'Lift' },
      ]} form={form} update={update} colors={colors} tristate />
    </>
  );
}

function PortionFields({ form, update, colors }: any) {
  return (
    <>
      <WizField label="Covered Area" placeholder="e.g. 5 Marla" value={form.coveredArea} onChangeText={(v: string) => update({ coveredArea: v })} colors={colors} />
      <Label colors={colors}>Utilities & Access</Label>
      <TogRow label="Separate Entrance" value={form.separateEntrance} onChange={(v: any) => update({ separateEntrance: v })} colors={colors} />
      <TogRow label="Separate Electricity Meter" value={form.sepElecMeter} onChange={(v: any) => update({ sepElecMeter: v })} colors={colors} />
      <TogRow label="Separate Gas Meter" value={form.sepGasMeter} onChange={(v: any) => update({ sepGasMeter: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'drawingRoom', label: 'Drawing Room' }, { key: 'tvLounge', label: 'TV Lounge' },
        { key: 'kitchen', label: 'Kitchen' }, { key: 'balcony', label: 'Balcony' },
        { key: 'terrace', label: 'Terrace' }, { key: 'storeRoom', label: 'Store' },
        { key: 'servantQuarter', label: 'Servant Quarter' }, { key: 'isCorner', label: 'Corner' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function RoomFields({ form, update, colors }: any) {
  return (
    <>
      <Label colors={colors}>Room Type</Label>
      <ChipRow options={['Single', 'Shared']} selected={form.roomType} onSelect={(v: string) => update({ roomType: v })} colors={colors} />
      <Label colors={colors}>Tenant Preference</Label>
      <ChipRow options={['Family Only', 'Male Only', 'Female Only', 'Any']} selected={form.familyPref} onSelect={(v: string) => update({ familyPref: v })} colors={colors} />
      <Row2>
        <WizField label="Available From" placeholder="e.g. 1 March" value={form.availableFrom} onChangeText={(v: string) => update({ availableFrom: v })} colors={colors} />
        <WizField label="Minimum Stay" placeholder="e.g. 3 months" value={form.minimumStay} onChangeText={(v: string) => update({ minimumStay: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Utilities Included in Rent</Label>
      <TogRow label="Electricity" value={form.electricityInc} onChange={(v: any) => update({ electricityInc: v })} colors={colors} />
      <TogRow label="Gas" value={form.gasInc} onChange={(v: any) => update({ gasInc: v })} colors={colors} />
      <TogRow label="Water" value={form.waterInc} onChange={(v: any) => update({ waterInc: v })} colors={colors} />
      <Label colors={colors}>Room Attributes</Label>
      <TogRow label="Attached Bathroom" value={form.attachedBath} onChange={(v: any) => update({ attachedBath: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'balcony', label: 'Balcony' }, { key: 'storeRoom', label: 'Wardrobe/Store' },
        { key: 'parking', label: 'Parking' }, { key: 'kitchen', label: 'Kitchen Access' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function FarmHouseFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Covered Area" placeholder="e.g. 10 Marla" value={form.coveredArea} onChangeText={(v: string) => update({ coveredArea: v })} colors={colors} />
        <WizField label="Farm Area" placeholder="e.g. 3 Acres" value={form.farmArea} onChangeText={(v: string) => update({ farmArea: v })} colors={colors} />
      </Row2>
      <WizField label="Water Source" placeholder="e.g. Canal + Tube Well" value={form.waterSource} onChangeText={(v: string) => update({ waterSource: v })} colors={colors} />
      <Label colors={colors}>Facilities</Label>
      <TogRow label="Road Access" value={form.roadAccess} onChange={(v: any) => update({ roadAccess: v })} colors={colors} />
      <TogRow label="Boundary Wall" value={form.boundaryWall} onChange={(v: any) => update({ boundaryWall: v })} colors={colors} />
      <TogRow label="Orchard" value={form.orchard} onChange={(v: any) => update({ orchard: v })} colors={colors} />
      <TogRow label="Tube Well" value={form.tubeWell} onChange={(v: any) => update({ tubeWell: v })} colors={colors} />
      <TogRow label="Guest House" value={form.guestHouse} onChange={(v: any) => update({ guestHouse: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'lawn', label: 'Lawn / Garden' }, { key: 'servantQuarter', label: 'Servant Quarter' },
        { key: 'storeRoom', label: 'Store Room' }, { key: 'garage', label: 'Parking / Garage' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function PlotFields({ form, update, colors }: any) {
  const isCommercial = form.propertyType === 'Commercial Plot';
  return (
    <>
      <Row2>
        <WizField label="Plot Dimensions" placeholder="e.g. 30×60 ft" value={form.plotDimensions} onChangeText={(v: string) => update({ plotDimensions: v })} colors={colors} />
        <WizField label="Road Front" placeholder="e.g. 30 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
      </Row2>
      <WizField label="Road Width" placeholder="e.g. 40 ft" value={form.roadWidth} onChangeText={(v: string) => update({ roadWidth: v })} colors={colors} />
      <Label colors={colors}>Development Status</Label>
      <ChipRow options={['Developed', 'Under Development', 'Undeveloped']} selected={form.devStatus} onSelect={(v: string) => update({ devStatus: v })} colors={colors} />
      {isCommercial && (
        <>
          <WizField label="Commercial Zone" placeholder="e.g. Main Bazaar Commercial Zone" value={form.industrialZone} onChangeText={(v: string) => update({ industrialZone: v })} colors={colors} />
          <WizField label="Floors Allowed" placeholder="e.g. 4" keyboardType="numeric" value={form.floors} onChangeText={(v: string) => update({ floors: v })} colors={colors} />
          <WizField label="NOC Status" placeholder="e.g. NOC Approved" value={form.nocStatus} onChangeText={(v: string) => update({ nocStatus: v })} colors={colors} />
        </>
      )}
      <Label colors={colors}>Plot Attributes</Label>
      <BoolGrid items={[
        { key: 'isCorner', label: 'Corner' }, { key: 'isMainRoad', label: 'Main Road' },
        { key: 'isParkFacing', label: 'Park Facing' }, { key: 'balcony', label: 'Mosque Facing' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function AgriFields({ form, update, colors }: any) {
  return (
    <>
      <WizField label="Land Type" placeholder="e.g. Irrigated, Barani, Canal Command" value={form.landType} onChangeText={(v: string) => update({ landType: v })} colors={colors} />
      <Row2>
        <WizField label="Road Front" placeholder="e.g. 100 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
        <WizField label="Road Width" placeholder="e.g. 30 ft" value={form.roadWidth} onChangeText={(v: string) => update({ roadWidth: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Water Access</Label>
      <TogRow label="Nehri (Canal) Water" value={form.nehriWater} onChange={(v: any) => update({ nehriWater: v })} colors={colors} />
      <TogRow label="Tube Well" value={form.tubeWell} onChange={(v: any) => update({ tubeWell: v })} colors={colors} />
      {form.tubeWell === true && (
        <>
          <Label colors={colors}>Tube Well Type</Label>
          <ChipRow options={['Electric', 'Diesel', 'Solar']} selected={form.tubeWellType} onSelect={(v: string) => update({ tubeWellType: v })} colors={colors} />
        </>
      )}
      <Label colors={colors}>Soil Type</Label>
      <ChipRow options={['Clay', 'Loam', 'Sandy', 'Silty', 'Mixed']} selected={form.soilType} onSelect={(v: string) => update({ soilType: v })} colors={colors} />
      <Label colors={colors}>Land Level</Label>
      <ChipRow options={['Level', 'Slightly Uneven', 'Undulating']} selected={form.landLevel} onSelect={(v: string) => update({ landLevel: v })} colors={colors} />
      <WizField label="Current Crop" placeholder="e.g. Cotton, Wheat, Sugarcane" value={form.currentCrop} onChangeText={(v: string) => update({ currentCrop: v })} colors={colors} />
      <WizField label="Trees / Plants" placeholder="e.g. 200 Mango trees" value={form.trees} onChangeText={(v: string) => update({ trees: v })} colors={colors} />
      <WizField label="Nearby Canal / River" placeholder="e.g. Near Pakpattan Canal" value={form.nearbyCanalRiver} onChangeText={(v: string) => update({ nearbyCanalRiver: v })} colors={colors} />
      <Label colors={colors}>Documents Available</Label>
      <TogRow label="Fard Available" value={form.fardAvailable} onChange={(v: any) => update({ fardAvailable: v })} colors={colors} />
      <TogRow label="Registry Available" value={form.registryAvailable} onChange={(v: any) => update({ registryAvailable: v })} colors={colors} />
      <TogRow label="Mutation Available" value={form.mutationAvailable} onChange={(v: any) => update({ mutationAvailable: v })} colors={colors} />
      <Label colors={colors}>Structures</Label>
      <BoolGrid items={[
        { key: 'boundaryWall', label: 'Boundary / Fencing' }, { key: 'guestHouse', label: 'Farm House' },
        { key: 'storeRoom', label: 'Store / Warehouse' }, { key: 'servantQuarter', label: 'Livestock Area' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function FarmOrchardFields({ form, update, colors }: any) {
  return (
    <>
      <Label colors={colors}>Farm Type</Label>
      <ChipRow options={['Crop Farm', 'Dairy Farm', 'Poultry Farm', 'Mixed Farm']} selected={form.farmType} onSelect={(v: string) => update({ farmType: v })} colors={colors} />
      <Label colors={colors}>Orchard Type</Label>
      <ChipRow options={['Mango', 'Citrus', 'Guava', 'Mixed', 'None']} selected={form.orchardType} onSelect={(v: string) => update({ orchardType: v })} colors={colors} />
      <Row2>
        <WizField label="Number of Trees" placeholder="e.g. 150" keyboardType="numeric" value={form.numberOfTrees} onChangeText={(v: string) => update({ numberOfTrees: v })} colors={colors} />
        <WizField label="Current Crop" placeholder="e.g. Wheat" value={form.currentCrop} onChangeText={(v: string) => update({ currentCrop: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Production Status</Label>
      <ChipRow options={['Producing', 'Developing', 'Fallow']} selected={form.productionStatus} onSelect={(v: string) => update({ productionStatus: v })} colors={colors} />
      <Label colors={colors}>Water & Utilities</Label>
      <TogRow label="Nehri Water" value={form.nehriWater} onChange={(v: any) => update({ nehriWater: v })} colors={colors} />
      <TogRow label="Tube Well" value={form.tubeWell} onChange={(v: any) => update({ tubeWell: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'boundaryWall', label: 'Boundary / Fencing' }, { key: 'guestHouse', label: 'Farmhouse' },
        { key: 'storeRoom', label: 'Storage' }, { key: 'servantQuarter', label: 'Livestock' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function ShopFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Shop Dimensions" placeholder="e.g. 12×20 ft" value={form.shopDimensions} onChangeText={(v: string) => update({ shopDimensions: v })} colors={colors} />
        <WizField label="Front Width" placeholder="e.g. 12 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Floor" placeholder="e.g. Ground" value={form.floorNumber} onChangeText={(v: string) => update({ floorNumber: v })} colors={colors} />
        <WizField label="Building Floors" placeholder="e.g. 5" keyboardType="numeric" value={form.totalFloors} onChangeText={(v: string) => update({ totalFloors: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Shop Attributes</Label>
      <TogRow label="Glass Front" value={form.glassFront} onChange={(v: any) => update({ glassFront: v })} colors={colors} />
      <TogRow label="Shutter" value={form.shutter} onChange={(v: any) => update({ shutter: v })} colors={colors} />
      <TogRow label="Washroom" value={form.washroom} onChange={(v: any) => update({ washroom: v })} colors={colors} />
      <TogRow label="Storage" value={form.storage} onChange={(v: any) => update({ storage: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'isCorner', label: 'Corner' }, { key: 'isMainRoad', label: 'Main Road' },
        { key: 'parking', label: 'Parking' }, { key: 'lift', label: 'Lift' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function OfficeFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Rooms / Cabins" placeholder="e.g. 6" keyboardType="numeric" value={form.cabins} onChangeText={(v: string) => update({ cabins: v })} colors={colors} />
        <WizField label="Washrooms" placeholder="e.g. 2" keyboardType="numeric" value={form.bathrooms} onChangeText={(v: string) => update({ bathrooms: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Floor" placeholder="e.g. 4" keyboardType="numeric" value={form.floorNumber} onChangeText={(v: string) => update({ floorNumber: v })} colors={colors} />
        <WizField label="Total Floors" placeholder="e.g. 12" keyboardType="numeric" value={form.totalFloors} onChangeText={(v: string) => update({ totalFloors: v })} colors={colors} />
      </Row2>
      <WizField label="Maintenance Charges" placeholder="e.g. PKR 5,000 / month" value={form.maintenanceCharges} onChangeText={(v: string) => update({ maintenanceCharges: v })} colors={colors} />
      <Label colors={colors}>Office Amenities</Label>
      <TogRow label="Meeting Room" value={form.meetingRoom} onChange={(v: any) => update({ meetingRoom: v })} colors={colors} />
      <TogRow label="Reception" value={form.reception} onChange={(v: any) => update({ reception: v })} colors={colors} />
      <TogRow label="Backup Power" value={form.backupPower} onChange={(v: any) => update({ backupPower: v })} colors={colors} />
      <TogRow label="Lift" value={form.lift} onChange={(v: any) => update({ lift: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'parking', label: 'Parking' }, { key: 'storeRoom', label: 'Kitchen / Pantry' },
        { key: 'isCorner', label: 'Corner Unit' }, { key: 'isMainRoad', label: 'Main Road View' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function BuildingFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Total Floors" placeholder="e.g. 8" keyboardType="numeric" value={form.totalFloors} onChangeText={(v: string) => update({ totalFloors: v })} colors={colors} />
        <WizField label="Front Width" placeholder="e.g. 40 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Number of Shops" placeholder="e.g. 10" keyboardType="numeric" value={form.numShops} onChangeText={(v: string) => update({ numShops: v })} colors={colors} />
        <WizField label="Number of Offices" placeholder="e.g. 4" keyboardType="numeric" value={form.numOffices} onChangeText={(v: string) => update({ numOffices: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Number of Apts" placeholder="e.g. 6" keyboardType="numeric" value={form.numApartments} onChangeText={(v: string) => update({ numApartments: v })} colors={colors} />
        <WizField label="Monthly Rental Income" placeholder="e.g. PKR 200,000" value={form.rentalIncome} onChangeText={(v: string) => update({ rentalIncome: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Occupancy Status</Label>
      <ChipRow options={['Fully Occupied', 'Partially Occupied', 'Vacant']} selected={form.occupancyStatus} onSelect={(v: string) => update({ occupancyStatus: v })} colors={colors} />
      <WizField label="Road Width" placeholder="e.g. 50 ft" value={form.roadWidth} onChangeText={(v: string) => update({ roadWidth: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'isCorner', label: 'Corner' }, { key: 'isMainRoad', label: 'Main Road' },
        { key: 'parking', label: 'Parking' }, { key: 'lift', label: 'Lift' },
        { key: 'storeRoom', label: 'Generator' }, { key: 'balcony', label: 'Solar' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function WarehouseFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Warehouse Height" placeholder="e.g. 25 ft" value={form.warehouseHeight} onChangeText={(v: string) => update({ warehouseHeight: v })} colors={colors} />
        <WizField label="Electricity Load" placeholder="e.g. 100 KVA" value={form.electricityLoad} onChangeText={(v: string) => update({ electricityLoad: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Road Front" placeholder="e.g. 60 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
        <WizField label="Road Width" placeholder="e.g. 40 ft" value={form.roadWidth} onChangeText={(v: string) => update({ roadWidth: v })} colors={colors} />
      </Row2>
      <WizField label="Covered Land Area" placeholder="e.g. 5 Kanal" value={form.coveredArea} onChangeText={(v: string) => update({ coveredArea: v })} colors={colors} />
      <Label colors={colors}>Access & Facilities</Label>
      <TogRow label="Truck / Heavy Vehicle Access" value={form.truckAccess} onChange={(v: any) => update({ truckAccess: v })} colors={colors} />
      <TogRow label="Loading / Unloading Area" value={form.storage} onChange={(v: any) => update({ storage: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'isMainRoad', label: 'Main Road' }, { key: 'parking', label: 'Parking' },
        { key: 'washroom', label: 'Office Space' }, { key: 'servantQuarter', label: 'Fire Safety' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function FactoryFields({ form, update, colors }: any) {
  return (
    <>
      <WizField label="Factory Type" placeholder="e.g. Textile, Food Processing, General" value={form.factoryType} onChangeText={(v: string) => update({ factoryType: v })} colors={colors} />
      <Row2>
        <WizField label="Electricity Load" placeholder="e.g. 500 KVA" value={form.electricityLoad} onChangeText={(v: string) => update({ electricityLoad: v })} colors={colors} />
        <WizField label="Industrial Zone" placeholder="e.g. GT Road Zone" value={form.industrialZone} onChangeText={(v: string) => update({ industrialZone: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Covered Area" placeholder="e.g. 10 Kanal" value={form.coveredArea} onChangeText={(v: string) => update({ coveredArea: v })} colors={colors} />
        <WizField label="Road Front" placeholder="e.g. 80 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Utilities & Access</Label>
      <TogRow label="Gas Connection" value={form.boundaryWall} onChange={(v: any) => update({ boundaryWall: v })} colors={colors} />
      <TogRow label="Truck / Heavy Vehicle Access" value={form.truckAccess} onChange={(v: any) => update({ truckAccess: v })} colors={colors} />
      <TogRow label="Machinery Included" value={form.machineryIncluded} onChange={(v: any) => update({ machineryIncluded: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'isMainRoad', label: 'Main Road' }, { key: 'storeRoom', label: 'Warehouse Area' },
        { key: 'washroom', label: 'Office Space' }, { key: 'servantQuarter', label: 'Labour Quarters' },
        { key: 'parking', label: 'Parking' }, { key: 'garage', label: 'Fire Safety' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function ShowroomFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Front Width" placeholder="e.g. 30 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
        <WizField label="Ceiling Height" placeholder="e.g. 14 ft" value={form.ceilingHeight} onChangeText={(v: string) => update({ ceilingHeight: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Floor" placeholder="e.g. Ground" value={form.floorNumber} onChangeText={(v: string) => update({ floorNumber: v })} colors={colors} />
        <WizField label="Display Area" placeholder="e.g. 2,000 sq ft" value={form.displayArea} onChangeText={(v: string) => update({ displayArea: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Showroom Attributes</Label>
      <TogRow label="Glass Front" value={form.glassFront} onChange={(v: any) => update({ glassFront: v })} colors={colors} />
      <TogRow label="Storage Area" value={form.storage} onChange={(v: any) => update({ storage: v })} colors={colors} />
      <TogRow label="Office Room" value={form.reception} onChange={(v: any) => update({ reception: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'isMainRoad', label: 'Main Road' }, { key: 'isCorner', label: 'Corner' },
        { key: 'parking', label: 'Parking' }, { key: 'washroom', label: 'Washroom' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function IndustrialLandFields({ form, update, colors }: any) {
  return (
    <>
      <Row2>
        <WizField label="Plot Dimensions" placeholder="e.g. 200×400 ft" value={form.plotDimensions} onChangeText={(v: string) => update({ plotDimensions: v })} colors={colors} />
        <WizField label="Road Front" placeholder="e.g. 100 ft" value={form.roadFront} onChangeText={(v: string) => update({ roadFront: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Road Width" placeholder="e.g. 60 ft" value={form.roadWidth} onChangeText={(v: string) => update({ roadWidth: v })} colors={colors} />
        <WizField label="Industrial Zone" placeholder="e.g. GT Road Zone" value={form.industrialZone} onChangeText={(v: string) => update({ industrialZone: v })} colors={colors} />
      </Row2>
      <Label colors={colors}>Development Status</Label>
      <ChipRow options={['Developed', 'Under Development', 'Undeveloped']} selected={form.devStatus} onSelect={(v: string) => update({ devStatus: v })} colors={colors} />
      <WizField label="Electricity Load Available" placeholder="e.g. 500 KVA available" value={form.electricityLoad} onChangeText={(v: string) => update({ electricityLoad: v })} colors={colors} />
      <WizField label="NOC / Industrial Approval" placeholder="e.g. Approved, Pending" value={form.nocStatus} onChangeText={(v: string) => update({ nocStatus: v })} colors={colors} />
      <Label colors={colors}>Access & Utilities</Label>
      <TogRow label="Heavy Vehicle Access" value={form.heavyVehicleAccess} onChange={(v: any) => update({ heavyVehicleAccess: v })} colors={colors} />
      <TogRow label="Possession Ready" value={form.orchard} onChange={(v: any) => update({ orchard: v })} colors={colors} />
      <BoolGrid items={[
        { key: 'isMainRoad', label: 'Near Highway' }, { key: 'isCorner', label: 'Corner' },
        { key: 'boundaryWall', label: 'Boundary Wall' }, { key: 'drainage', label: 'Drainage / Sewerage' },
      ]} form={form} update={update} colors={colors} />
    </>
  );
}

function ProjectFields({ form, update, colors }: any) {
  return (
    <>
      <WizField label="Project / Society Name" placeholder="e.g. Green Valley Housing Society" value={form.projectName} onChangeText={(v: string) => update({ projectName: v })} colors={colors} />
      <WizField label="Developer / Builder" placeholder="e.g. OG Developers" value={form.developer} onChangeText={(v: string) => update({ developer: v })} colors={colors} />
      <Row2>
        <WizField label="Total Units / Plots" placeholder="e.g. 500" keyboardType="numeric" value={form.totalUnits} onChangeText={(v: string) => update({ totalUnits: v })} colors={colors} />
        <WizField label="Starting Price (PKR)" placeholder="e.g. 3000000" keyboardType="numeric" value={form.startingPrice} onChangeText={(v: string) => update({ startingPrice: v })} colors={colors} />
      </Row2>
      <WizField label="Plot Sizes Available" placeholder="e.g. 5 Marla, 10 Marla, 1 Kanal" value={form.plotSizes} onChangeText={(v: string) => update({ plotSizes: v })} colors={colors} />
      <WizField label="Down Payment" placeholder="e.g. 20%" value={form.downPayment} onChangeText={(v: string) => update({ downPayment: v })} colors={colors} />
      <WizField label="Installment Plan" placeholder="e.g. 36 monthly installments" value={form.installmentPlan} onChangeText={(v: string) => update({ installmentPlan: v })} colors={colors} />
      <WizField label="Possession Date" placeholder="e.g. Dec 2026" value={form.possessionDate} onChangeText={(v: string) => update({ possessionDate: v })} colors={colors} />
      <Label colors={colors}>Development Status</Label>
      <ChipRow options={['Launching', 'Under Development', 'Fully Developed', 'Possession Given']} selected={form.devStatus} onSelect={(v: string) => update({ devStatus: v })} colors={colors} />
    </>
  );
}

function AptProjectFields({ form, update, colors }: any) {
  return (
    <>
      <WizField label="Project Name" placeholder="e.g. Skyline Apartments" value={form.projectName} onChangeText={(v: string) => update({ projectName: v })} colors={colors} />
      <WizField label="Developer" placeholder="e.g. OG Developers" value={form.developer} onChangeText={(v: string) => update({ developer: v })} colors={colors} />
      <Row2>
        <WizField label="Total Floors" placeholder="e.g. 15" keyboardType="numeric" value={form.totalFloors} onChangeText={(v: string) => update({ totalFloors: v })} colors={colors} />
        <WizField label="Available Units" placeholder="e.g. 24" keyboardType="numeric" value={form.totalUnits} onChangeText={(v: string) => update({ totalUnits: v })} colors={colors} />
      </Row2>
      <Row2>
        <WizField label="Bedrooms" placeholder="e.g. 2-4 BHK" value={form.bedrooms} onChangeText={(v: string) => update({ bedrooms: v })} colors={colors} />
        <WizField label="Starting Price" placeholder="e.g. PKR 8,000,000" value={form.startingPrice} onChangeText={(v: string) => update({ startingPrice: v })} colors={colors} />
      </Row2>
      <WizField label="Down Payment" placeholder="e.g. 30%" value={form.downPayment} onChangeText={(v: string) => update({ downPayment: v })} colors={colors} />
      <WizField label="Installment Plan" placeholder="e.g. 48 monthly installments" value={form.installmentPlan} onChangeText={(v: string) => update({ installmentPlan: v })} colors={colors} />
      <WizField label="Possession Date" placeholder="e.g. June 2027" value={form.possessionDate} onChangeText={(v: string) => update({ possessionDate: v })} colors={colors} />
      <Label colors={colors}>Construction Status</Label>
      <ChipRow options={['Launching', 'Foundation', 'Under Construction', 'Finishing', 'Complete']} selected={form.devStatus} onSelect={(v: string) => update({ devStatus: v })} colors={colors} />
    </>
  );
}

// ── Features ───────────────────────────────────────────────────────────────────

function StepFeatures({ form, update, colors, category }: any) {
  const available = FEATURES_BY_CAT[category as PropCategory] ?? FEATURES_BY_CAT.residential;
  const toggle = (f: string) => {
    const features = form.features.includes(f) ? form.features.filter((x: string) => x !== f) : [...form.features, f];
    update({ features });
  };
  return (
    <AnimatedReveal>
      <SectionHeading title="Features" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>Select all that apply. These appear as highlighted tags on your listing.</Text>
      <View style={s.featureGrid}>
        {available.map((f: string) => {
          const sel = form.features.includes(f);
          return (
            <Pressable key={f} onPress={() => toggle(f)}
               style={[s.featureChip, glassControlStyle(colors, sel ? 'selected' : 'secondary'), { borderWidth: sel ? 1.5 : 1 }]}>
              {sel && <Feather name="check" size={11} color={colors.selectionForeground} />}
              <Text style={[s.featureText, { color: sel ? colors.selectionForeground : colors.foreground, fontWeight: sel ? '600' : '400' }]}>{f}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[s.stepSub, { color: colors.mutedForeground, marginTop: 8 }]}>{form.features.length} selected</Text>
    </AnimatedReveal>
  );
}

// ── Photos and media ───────────────────────────────────────────────────────────

function StepMedia({ form, update, colors, errors, pickPhotos, pickVideo }: any) {
  return (
    <AnimatedReveal>
      <SectionHeading title="Photos" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>Add clear photos of the property. Choose one as your cover.</Text>

      <View style={s.photoGrid}>
        <Pressable
          testID="add-listing-photos"
          accessibilityRole="button"
          accessibilityLabel="Add property photos"
          onPress={pickPhotos}
          style={({ pressed }) => [s.photoUploadTile, { borderColor: errors.photos ? colors.action : colors.action + '88', backgroundColor: colors.selectionBackground, opacity: pressed ? 0.78 : 1 }]}
        >
          <View style={[s.photoUploadIcon, { backgroundColor: colors.action }]}>
            <Feather name="plus" size={23} color={colors.actionForeground} />
          </View>
          <Text style={[s.photoUploadTitle, { color: colors.action }]}>Add photos</Text>
          <Text style={[s.photoUploadMeta, { color: colors.mutedForeground }]}>JPG or PNG · up to 30</Text>
        </Pressable>
        <View style={s.photoGridTiles}>
          {Array.from({ length: 4 }, (_, slot) => {
            const uri = form.photos[slot];
            if (!uri) {
              return (
                <Pressable
                  key={`empty-${slot}`}
                  accessibilityRole="button"
                  accessibilityLabel="Add property photo"
                  onPress={pickPhotos}
                  style={[s.photoEmptyTile, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                >
                  <Feather name="image" size={17} color={colors.mutedForeground} />
                </Pressable>
              );
            }
            return (
              <View key={`${uri}-${slot}`} style={s.photoFilledTile}>
                <Image source={{ uri }} style={s.photoGridImage} resizeMode="cover" />
                {slot === form.coverPhotoIndex && (
                  <View style={[s.coverBadge, { backgroundColor: colors.gold }]}>
                    <Text style={[s.coverText, { color: colors.goldForeground }]}>COVER</Text>
                  </View>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={slot === form.coverPhotoIndex ? 'Cover photo' : 'Set as cover photo'}
                  onPress={() => update({ coverPhotoIndex: slot })}
                  style={[s.photoCoverAction, { backgroundColor: colors.card }]}
                >
                  <Feather name="star" size={12} color={slot === form.coverPhotoIndex ? colors.goldForeground : colors.foreground} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                  onPress={() => update({
                    photos: form.photos.filter((_: string, index: number) => index !== slot),
                    coverPhotoIndex: form.coverPhotoIndex === slot ? 0 : form.coverPhotoIndex > slot ? form.coverPhotoIndex - 1 : form.coverPhotoIndex,
                  })}
                  style={[s.photoRemoveAction, { backgroundColor: colors.marketplaceNavy }]}
                >
                  <Feather name="x" size={11} color={colors.marketplaceSurface} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
      <Text style={[s.photoCount, { color: colors.mutedForeground }]}>{form.photos.length}/30 photos · Tap the star icon to choose the cover</Text>
      {form.photos.length > 4 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }} contentContainerStyle={{ gap: 8 }}>
          {form.photos.slice(4).map((uri: string, offset: number) => {
            const index = offset + 4;
            return (
              <View key={`${uri}-${index}`} style={s.thumbWrap}>
                <Image source={{ uri }} style={s.thumb} resizeMode="cover" />
                {index === form.coverPhotoIndex && (
                  <View style={[s.coverBadge, { backgroundColor: colors.gold }]}><Text style={[s.coverText, { color: colors.goldForeground }]}>COVER</Text></View>
                )}
                <Pressable onPress={() => update({ coverPhotoIndex: index })} style={[s.thumbStarBtn, { backgroundColor: colors.card }]}>
                  <Feather name="star" size={9} color={index === form.coverPhotoIndex ? colors.goldForeground : colors.foreground} />
                </Pressable>
                <Pressable onPress={() => update({ photos: form.photos.filter((_: string, i: number) => i !== index), coverPhotoIndex: form.coverPhotoIndex === index ? 0 : form.coverPhotoIndex > index ? form.coverPhotoIndex - 1 : form.coverPhotoIndex })} style={[s.thumbRemove, { backgroundColor: colors.marketplaceNavy }]}>
                  <Feather name="x" size={10} color={colors.marketplaceSurface} />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      )}
      {errors.photos ? <Text style={s.errorText}>{errors.photos}</Text> : null}

      <View style={[s.videoTourRow, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 14 }]}>
        <View style={s.mediaRow}>
          <View style={[s.mediaIconWrap, { backgroundColor: colors.actionSoft }]}>
            <Feather name="video" size={16} color={colors.action} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.mediaTitle, { color: colors.foreground }]}>Add a video tour</Text>
            <Text style={[s.photoUploadMeta, { color: colors.mutedForeground }]}>A walkthrough can help buyers understand the space.</Text>
          </View>
          <Pressable
            testID="listing-video-toggle"
            accessibilityRole="switch"
            accessibilityLabel="Video tour"
            accessibilityState={{ checked: Boolean(form.video) }}
            onPress={() => form.video ? update({ video: null }) : pickVideo()}
            style={[s.switchTrack, s.videoSwitch, { backgroundColor: form.video ? colors.action : colors.border }]}
          >
            <View style={[s.switchKnob, { backgroundColor: colors.card, alignSelf: form.video ? 'flex-end' : 'flex-start' }]} />
          </Pressable>
        </View>
        {form.video ? (
          <View style={[s.videoCard, { backgroundColor: colors.secondary, borderColor: colors.border, marginTop: 10 }]}>
            <Feather name="film" size={20} color={colors.action} />
            <Text style={[s.videoName, { color: colors.foreground }]} numberOfLines={1}>{form.video.filename ?? 'video.mp4'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Remove video" onPress={() => update({ video: null })} hitSlop={8}>
              <Feather name="trash-2" size={16} color={colors.foreground} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </AnimatedReveal>
  );
}

// ── Ownership and documents ────────────────────────────────────────────────────

function StepDocs({ form, update, colors, user, category }: any) {
  const docOptions = DOCUMENTS_BY_CAT[category as PropCategory] ?? DOCUMENTS_BY_CAT.residential;
  const toggleDoc = (d: string) => {
    const docs = form.documents.includes(d) ? form.documents.filter((x: string) => x !== d) : [...form.documents, d];
    update({ documents: docs });
  };
  return (
    <AnimatedReveal>
      <SectionHeading title="Ownership documents" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>Choose the documents you can provide for admin verification.</Text>

      {/* Ownership & Documents */}
      <Label colors={colors}>Your Role</Label>
      <ChipRow options={OWNERSHIP_OPTS} labels={OWNERSHIP_LABELS} selected={form.ownershipStatus} onSelect={(v: string) => update({ ownershipStatus: v })} colors={colors} />

      <Label colors={colors}>Documents you can provide</Label>
      <Text style={[s.privacyNote, { color: colors.mutedForeground }]}>
        Document files cannot be uploaded here. Your selection helps the review team and is not shown publicly.
      </Text>
      <View style={s.featureGrid}>
        {docOptions.map((d: string) => {
          const sel = form.documents.includes(d);
          return (
            <Pressable key={d} onPress={() => toggleDoc(d)}
              style={[s.featureChip, glassControlStyle(colors, sel ? 'selected' : 'secondary'), { borderWidth: sel ? 1.5 : 1 }]}>
              {sel && <Feather name="check" size={11} color={colors.selectionForeground} />}
              <Text style={[s.featureText, { color: sel ? colors.selectionForeground : colors.foreground, fontWeight: sel ? '600' : '400' }]}>{d}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Contact */}
      <View style={[s.contactCard, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 8 }]}>
        <Text style={[s.label, { color: colors.foreground, marginBottom: 10 }]}>Contact details from your profile</Text>
        {[
          { icon: 'user' as const, label: 'Name', val: user?.name ?? '—' },
          { icon: 'phone' as const, label: 'Phone', val: user?.phone ?? '—' },
        ].map((r) => (
          <View key={r.label} style={s.contactRow}>
            <Feather name={r.icon} size={13} color={colors.mutedForeground} />
            <Text style={[s.contactLabel, { color: colors.mutedForeground }]}>{r.label}</Text>
            <Text style={[s.contactValue, { color: colors.foreground }]}>{r.val}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 8, marginTop: 6 }}>
        <ToggleRow label="WhatsApp contact visible" value={form.showWhatsApp} onChange={(v: boolean) => update({ showWhatsApp: v })} colors={colors} />
        <ToggleRow label="Allow phone calls" value={form.allowCalls} onChange={(v: boolean) => update({ allowCalls: v })} colors={colors} />
      </View>
      {form.allowCalls && (
        <>
          <Label colors={colors}>Best time to call</Label>
          <ChipRow
            options={['Anytime', 'Morning', 'Afternoon', 'Evening']}
            selected={form.bestTimeToCall}
            onSelect={(value: string) => update({ bestTimeToCall: value })}
            colors={colors}
          />
        </>
      )}

      <NavyGradientSurface style={[s.hintBox, { backgroundColor: colors.selectionBackground, marginTop: 14 }]}>
        <Feather name="shield" size={12} color={colors.primary} />
        <Text style={[s.hintText, { color: colors.primary }]}>
          Your listing will be reviewed by the OG Landmark team before it goes live.
        </Text>
      </NavyGradientSurface>
    </AnimatedReveal>
  );
}

// ── Ad preview ─────────────────────────────────────────────────────────────────

function StepPreview({ form, colors, category }: any) {
  const priceLabel = form.purpose === 'Rent'
    ? `PKR ${Number(form.price.replace(/[^0-9]/g, '') || '0').toLocaleString()} / mo`
    : `PKR ${Number(form.price.replace(/[^0-9]/g, '') || '0').toLocaleString()}`;
  const location = [form.locality, form.society, form.city].filter(Boolean).join(', ');
  const typeInfo = PROPERTY_TYPES.find((t) => t.key === form.propertyType);
  const previewDetails = Object.entries(form)
    .filter(([key, value]) => (
      ![
        'photos', 'video', 'coverPhotoIndex', 'features', 'documents',
        'description', 'keyHighlights', 'showWhatsApp', 'allowCalls',
        'latitude', 'longitude', 'locationAccuracy', 'locationSource',
        'placeId', 'country', 'province',
      ].includes(key)
      && value !== '' && value !== null && value !== false
      && !(Array.isArray(value) && value.length === 0)
    ))
    .map(([key, value]) => ({
      label: PREVIEW_LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      value: value === true ? 'Yes' : String(value),
    }));

  return (
    <AnimatedReveal>
      <SectionHeading title="Ad preview" colors={colors} />
      <Text style={[s.stepSub, { color: colors.mutedForeground }]}>This is how buyers will see your ad after it is approved.</Text>

      <View style={[s.previewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {form.photos.length > 0 ? (
          <>
            <View style={s.previewHeroWrap}>
              <Image source={{ uri: form.photos[form.coverPhotoIndex] ?? form.photos[0] }} style={s.previewImage} resizeMode="cover" />
              <NavyGradientSurface style={[s.previewPhotoCount, { backgroundColor: '#001F3FCC' }]}>
                <Feather name="image" size={11} color="#FFFDF7" />
                <Text style={s.previewPhotoCountText}>{form.photos.length} photo{form.photos.length === 1 ? '' : 's'}</Text>
              </NavyGradientSurface>
            </View>
            {form.photos.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.previewGallery} style={{ backgroundColor: colors.secondary }}>
                {form.photos.map((uri: string, i: number) => (
                  <View key={`${uri}-${i}`} style={[s.previewThumbWrap, i === form.coverPhotoIndex && { borderColor: colors.action, borderWidth: 2 }]}>
                    <Image source={{ uri }} style={s.previewThumb} resizeMode="cover" />
                    {i === form.coverPhotoIndex && (
                      <NavyGradientSurface style={[s.previewCoverMark, { backgroundColor: colors.action }]}>
                        <Feather name="star" size={8} color={colors.actionForeground} />
                      </NavyGradientSurface>
                    )}
                  </View>
                ))}
              </ScrollView>
            )}
          </>
        ) : (
          <View style={[s.previewImagePlaceholder, { backgroundColor: colors.secondary }]}>
            <View style={[s.previewEmptyIcon, { backgroundColor: colors.accent, borderColor: colors.border }]}>
              <PropertyTypeIcon type={form.propertyType} colors={colors} size={25} />
            </View>
            <Text style={[s.stepSub, { color: colors.mutedForeground, marginTop: 6 }]}>No cover photo</Text>
          </View>
        )}
        <View style={s.previewBody}>
          <View style={s.previewRow}>
            <NavyGradientSurface style={[s.statusBadge, { backgroundColor: form.purpose === 'Rent' ? colors.primary : colors.action }]}>
              <Text style={s.statusBadgeText}>FOR {form.purpose.toUpperCase()}</Text>
            </NavyGradientSurface>
            <View style={[s.statusBadge, { backgroundColor: colors.secondary, borderColor: colors.border, borderWidth: 1 }]}>
              <Text style={[s.statusBadgeText, { color: colors.foreground }]}>{form.propertyType.toUpperCase()}</Text>
            </View>
          </View>
          <Text style={[s.previewTitle, { color: colors.foreground }]}>
            {form.title || `${form.propertyType} ${form.purpose === 'Rent' ? 'for Rent' : 'for Sale'} in ${form.city}`}
          </Text>
          <Text style={[s.previewPrice, { color: colors.action }]}>{priceLabel}{form.isNegotiable ? ' · Negotiable' : ''}</Text>
          {location ? (
            <View style={s.previewMeta}>
              <Feather name="map-pin" size={12} color={colors.mutedForeground} />
              <Text style={[s.previewMetaText, { color: colors.mutedForeground }]}>{location}</Text>
            </View>
          ) : null}
          <View style={s.previewMeta}>
            <Feather name="maximize" size={12} color={colors.mutedForeground} />
            <Text style={[s.previewMetaText, { color: colors.mutedForeground }]}>{form.area} {form.areaUnit}</Text>
            {form.bedrooms ? <Text style={[s.previewMetaText, { color: colors.mutedForeground }]}>· {form.bedrooms} Beds</Text> : null}
            {form.bathrooms ? <Text style={[s.previewMetaText, { color: colors.mutedForeground }]}>· {form.bathrooms} Baths</Text> : null}
          </View>
          {form.features.length > 0 && (
            <View style={s.featureChipRow}>
              {form.features.slice(0, 5).map((f: string) => (
                <View key={f} style={[s.previewTag, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Text style={[s.previewTagText, { color: colors.foreground }]}>{f}</Text>
                </View>
              ))}
              {form.features.length > 5 && (
                <View style={[s.previewTag, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Text style={[s.previewTagText, { color: colors.mutedForeground }]}>+{form.features.length - 5}</Text>
                </View>
              )}
            </View>
          )}
          {form.description ? (
            <Text style={[s.previewDesc, { color: colors.mutedForeground }]} numberOfLines={3}>{form.description}</Text>
          ) : null}
          {previewDetails.length > 0 && (
            <View style={[s.previewDetails, { borderTopColor: colors.border }]}>
              <View style={s.previewDetailsHeader}>
                <Feather name="list" size={13} color={colors.action} />
                <Text style={[s.previewDetailsTitle, { color: colors.foreground }]}>All listing details</Text>
              </View>
              <View style={s.previewDetailsGrid}>
                {previewDetails.map((detail) => (
                  <View key={detail.label} style={[s.previewDetailItem, { backgroundColor: colors.secondary }]}>
                    <Text style={[s.previewDetailLabel, { color: colors.mutedForeground }]}>{detail.label}</Text>
                    <Text style={[s.previewDetailValue, { color: colors.foreground }]} numberOfLines={2}>{detail.value}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          <NavyGradientSurface style={[s.previewReview, { backgroundColor: colors.selectionBackground, borderColor: colors.selectionBorder + '55' }]}>
            <Feather name="clock" size={12} color={colors.primary} />
            <Text style={[s.previewReviewText, { color: colors.primary }]}>Pending review · Not yet public · {form.photos.length} photo(s) · {form.documents.length} doc(s)</Text>
          </NavyGradientSurface>
        </View>
      </View>
    </AnimatedReveal>
  );
}

const PREVIEW_LABELS: Record<string, string> = {
  propertyType: 'Property type',
  purpose: 'Purpose',
  city: 'City',
  locality: 'Area',
  society: 'Society',
  block: 'Block',
  street: 'Street',
  landmark: 'Landmark',
  fullAddress: 'Pinned address',
  streetAddress: 'Street address',
  district: 'District',
  tehsil: 'Tehsil',
  postalCode: 'Postal code',
  title: 'Listing title',
  price: 'Price',
  isNegotiable: 'Price negotiable',
  area: 'Area',
  areaUnit: 'Area unit',
  bedrooms: 'Bedrooms',
  bathrooms: 'Bathrooms',
  floors: 'Floors',
  coveredArea: 'Covered area',
  furnishing: 'Furnishing',
  constructionYear: 'Construction year',
  parking: 'Parking',
  facing: 'Facing',
  isCorner: 'Corner',
  isMainRoad: 'Main road',
  isParkFacing: 'Park facing',
  roadFront: 'Road front',
  plotDimensions: 'Plot dimensions',
  possessionStatus: 'Possession status',
  floorNumber: 'Floor number',
  totalFloors: 'Total floors',
  maintenanceCharges: 'Maintenance charges',
  roadWidth: 'Road width',
  devStatus: 'Development status',
  landType: 'Land type',
  currentCrop: 'Current crop',
  trees: 'Trees / plants',
  nearbyCanalRiver: 'Nearby canal / river',
  nearbyPlaces: 'Nearby places',
  bestTimeToCall: 'Best time to call',
  farmType: 'Farm type',
  orchardType: 'Orchard type',
  numberOfTrees: 'Number of trees',
  productionStatus: 'Production status',
  shopDimensions: 'Shop dimensions',
  cabins: 'Rooms / cabins',
  numShops: 'Number of shops',
  numOffices: 'Number of offices',
  numApartments: 'Number of apartments',
  occupancyStatus: 'Occupancy status',
  rentalIncome: 'Rental income',
  warehouseHeight: 'Warehouse height',
  electricityLoad: 'Electricity load',
  factoryType: 'Factory type',
  industrialZone: 'Industrial zone',
  ceilingHeight: 'Ceiling height',
  displayArea: 'Display area',
  nocStatus: 'NOC status',
  projectName: 'Project / society',
  developer: 'Developer',
  totalUnits: 'Total units',
  startingPrice: 'Starting price',
  paymentPlan: 'Payment plan',
  downPayment: 'Down payment',
  installmentPlan: 'Installment plan',
  possessionDate: 'Possession date',
  plotSizes: 'Plot sizes',
};

// ── Shared UI atoms ────────────────────────────────────────────────────────────

function SectionHeading({ title, colors }: { title: string; colors: any }) {
  return (
    <View style={s.sectionHeading}>
      <View style={[s.sectionMarker, { backgroundColor: colors.marketplaceGold }]} />
      <Text style={[s.stepTitle, { color: colors.foreground }]}>{title}</Text>
    </View>
  );
}

function Label({ children, colors }: { children: React.ReactNode; colors: any }) {
  return <Text style={[s.label, { color: colors.foreground }]}>{children}</Text>;
}

function Row2({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 12 }}>{React.Children.map(children, (c) => <View style={{ flex: 1 }}>{c}</View>)}</View>;
}

function WizField({ label, placeholder, value, onChangeText, keyboardType, colors, error, multiline, optional, autoCapitalize, maxLength }: any) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? (
        <Text style={[s.label, { color: colors.foreground }]}>
          {label}{optional ? <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }}> (optional)</Text> : null}
        </Text>
      ) : null}
      <View style={[s.inputWrap, { borderColor: error ? '#001F3F' : colors.border, backgroundColor: colors.card }]}>
        <TextInput
          value={value} onChangeText={onChangeText}
          placeholder={placeholder} placeholderTextColor={colors.mutedForeground}
          keyboardType={keyboardType ?? 'default'} multiline={multiline}
          autoCapitalize={autoCapitalize} maxLength={maxLength}
          numberOfLines={multiline ? 3 : 1} textAlignVertical={multiline ? 'top' : 'center'}
          style={[s.input, { color: colors.foreground, minHeight: multiline ? 72 : undefined }]}
        />
      </View>
      {error ? <Text style={s.errorText}>{error}</Text> : null}
    </View>
  );
}

function ChipRow({ options, selected, onSelect, colors, labels = {} }: { options: string[]; selected: string; onSelect: (v: string) => void; colors: any; labels?: Record<string, string> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onSelect(o)}
           style={[s.chip, glassControlStyle(colors, selected === o ? 'selected' : 'secondary'), { borderWidth: selected === o ? 1.5 : 1 }]}>
           <Text style={[s.chipText, { color: selected === o ? colors.selectionForeground : colors.foreground, fontWeight: selected === o ? '600' : '400' }]}>{labels[o] ?? o}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function ToggleRow({ label, value, onChange, colors }: { label: string; value: boolean | null; onChange: (v: any) => void; colors: any }) {
  const isOn = value === true;
  return (
    <Pressable onPress={() => onChange(!value)}
      style={[s.toggleRow, glassControlStyle(colors, isOn ? 'selected' : 'secondary')]}>
      <Text style={[s.toggleLabel, { color: colors.foreground }]}>{label}</Text>
      <NavyGradientSurface style={[s.togglePill, { backgroundColor: isOn ? colors.action : colors.border }]}>
        <Text style={[s.togglePillText, { color: '#FFFDF7' }]}>{isOn ? 'Yes' : 'No'}</Text>
      </NavyGradientSurface>
    </Pressable>
  );
}

function SwitchChoice({ label, hint, value, onChange, colors }: { label: string; hint: string; value: boolean; onChange: (value: boolean) => void; colors: any }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[s.switchChoice, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={s.switchChoiceCopy}>
        <Text style={[s.switchChoiceTitle, { color: colors.foreground }]}>{label}</Text>
        <Text style={[s.switchChoiceHint, { color: colors.mutedForeground }]}>{hint}</Text>
      </View>
      <View style={[s.switchTrack, { backgroundColor: value ? colors.action : colors.border }]}>
        <View style={[s.switchKnob, { backgroundColor: colors.card, alignSelf: value ? 'flex-end' : 'flex-start' }]} />
      </View>
    </Pressable>
  );
}

// Tristate toggle: null (—) / true (Yes) / false (No)
function TogRow({ label, value, onChange, colors }: { label: string; value: boolean | null; onChange: (v: any) => void; colors: any }) {
  const isOn = value === true;
  const isOff = value === false;
  return (
    <Pressable
      onPress={() => onChange(value === null ? true : value === true ? false : null)}
      style={[s.toggleRow, glassControlStyle(colors, isOn ? 'selected' : 'secondary'), { marginBottom: 8 }]}>
      <Text style={[s.toggleLabel, { color: colors.foreground }]}>{label}</Text>
      <NavyGradientSurface style={[s.togglePill, { backgroundColor: isOn ? colors.action : isOff ? '#001F3F22' : colors.border }]}>
        <Text style={[s.togglePillText, { color: isOn ? '#FFFDF7' : isOff ? '#001F3F' : colors.mutedForeground }]}>
          {value === null ? '—' : isOn ? 'Yes' : 'No'}
        </Text>
      </NavyGradientSurface>
    </Pressable>
  );
}

// Bool grid — togglable chips (for simple boolean attributes)
function BoolGrid({ items, form, update, colors, tristate }: { items: { key: string; label: string }[]; form: any; update: any; colors: any; tristate?: boolean }) {
  return (
    <View style={[s.featureGrid, { marginBottom: 14 }]}>
      {items.map((it) => {
        const val = (form as any)[it.key];
        const sel = tristate ? val === true : val === true || val === 1;
        return (
          <Pressable key={it.key}
            onPress={() => update({ [it.key]: tristate ? (val === null ? true : val === true ? false : null) : !val })}
             style={[s.featureChip, glassControlStyle(colors, sel ? 'selected' : 'secondary'), { borderWidth: sel ? 1.5 : 1 }]}>
            {sel && <Feather name="check" size={11} color={colors.selectionForeground} />}
            <Text style={[s.featureText, { color: sel ? colors.selectionForeground : colors.foreground, fontWeight: sel ? '600' : '400' }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  screen:               { flex: 1 },
  // Header
  header:               { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, paddingHorizontal: 16, paddingBottom: 12 },
  backBtn:              { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle:          { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 24, textAlign: 'center' },
  helpBtn:              { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  topGlow:              { position: 'absolute', top: 0, left: '-28%', width: '156%', height: 270, borderBottomLeftRadius: 180, borderBottomRightRadius: 180, opacity: 0.34 },
  // Single-page sections
  listingHeroCard:      { borderRadius: 19, borderWidth: 1, padding: 16, marginBottom: 14, gap: 7, overflow: 'hidden', elevation: 3 },
  listingHeroTitle:     { fontFamily: 'Inter_700Bold', fontSize: 17, lineHeight: 21, letterSpacing: -0.2 },
  listingHeroSubtitle:  { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14, opacity: 0.84 },
  heroSegments:         { flexDirection: 'row', gap: 5, marginTop: 3 },
  heroSegment:          { height: 4, borderRadius: 5, flex: 1 },
  listingHeroFootnote:  { fontFamily: 'Inter_600SemiBold', fontSize: 9, opacity: 0.9, marginTop: 0 },
  qualityCard:          { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 16, gap: 7, elevation: 1 },
  qualityHeader:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  qualityTitle:         { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  qualityValue:         { fontFamily: 'Inter_700Bold', fontSize: 16 },
  qualityTrack:         { height: 6, borderRadius: 8, overflow: 'hidden' },
  qualityFill:          { height: 6, borderRadius: 8 },
  qualityHint:          { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  formSection:          { marginBottom: 16 },
  validationBanner:     { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 14, marginBottom: 16 },
  validationText:        { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17, flex: 1 },
  transactionToggle:    { marginBottom: 16 },
  transactionToggleTrack:{ flexDirection: 'row', gap: 2, borderRadius: 16, padding: 4 },
  transactionToggleOption:{ flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 13 },
  transactionToggleText:{ fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  sectionHeading:       { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 },
  sectionMarker:        { width: 3, height: 16, borderRadius: 3 },
  stepTitle:            { fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 20, marginBottom: 0 },
  stepSub:              { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17, marginBottom: 12 },
  label:                { fontFamily: 'Inter_600SemiBold', fontSize: 10, marginBottom: 7, marginTop: 1 },
  priceAreaRow:         { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  areaUnitField:        { width: '38%', marginBottom: 8 },
  fieldCaption:         { fontFamily: 'Inter_600SemiBold', fontSize: 10, marginBottom: 5, marginTop: 1 },
  areaUnitSelect:       { minHeight: 43, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 13, padding: 3 },
  areaUnitOption:       { flex: 1, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  choiceSection:        { marginTop: 4, marginBottom: 10 },
  choiceChips:          { flexDirection: 'row', gap: 8 },
  choiceChip:           { flex: 1, minHeight: 37, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  choiceChipText:       { fontFamily: 'Inter_600SemiBold', fontSize: 10, textAlign: 'center' },
  // Type selection
  primaryTypeGrid:      { flexDirection: 'row', gap: 8, marginTop: 2, marginBottom: 5 },
  primaryTypeTile:      { flex: 1, height: 62, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 5, elevation: 1 },
  primaryTypeLabel:     { fontFamily: 'Inter_600SemiBold', fontSize: 9, lineHeight: 12, textAlign: 'center' },
  moreTypesButton:      { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  moreTypesText:        { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  currentTypeChip:      { alignSelf: 'flex-start', minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, marginBottom: 5 },
  currentTypeText:      { fontFamily: 'Inter_600SemiBold', fontSize: 10, maxWidth: 200 },
  typeGroupTabs:        { gap: 7, paddingBottom: 10 },
  groupTab:             { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  groupTabText:         { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  typeGrid:             { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 7 },
  typeCard:             { width: '31%', minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 6, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  typeIconTile:         { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  typeEmoji:            { fontSize: 24, lineHeight: 30, includeFontPadding: false, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  previewTypeEmoji:     { fontSize: 25, lineHeight: 32, includeFontPadding: false, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  portionIllustration:  { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  portionDirectionBadge:{ position: 'absolute', right: 0, width: 15, height: 15, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  portionDirectionBadgeUp: { top: 0 },
  portionDirectionBadgeDown: { bottom: 0 },
  typeSelectedMark:     { position: 'absolute', top: 7, right: 7, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  typeLabel:            { fontFamily: 'Inter_600SemiBold', fontSize: 9, textAlign: 'center', lineHeight: 12 },
  // Purpose
  purposeRow:           { flexDirection: 'row', gap: 12, marginBottom: 20 },
  purposeBtn:           { borderWidth: 1, borderRadius: 12, paddingVertical: 9, alignItems: 'center' },
  purposeBtnText:       { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  // Inputs
  inputWrap:            { borderRadius: 13, borderWidth: 1, overflow: 'hidden', marginBottom: 2 },
  input:                { fontFamily: 'Inter_400Regular', fontSize: 12, paddingHorizontal: 13, paddingVertical: 12 },
  unitSeg:              { flexDirection: 'row', gap: 5 },
  unitBtn:              { flex: 1, height: 38, borderRadius: 8, borderWidth: 1, alignItems: 'stretch', justifyContent: 'center' },
  unitText:             { fontFamily: 'Inter_600SemiBold', fontSize: 11, textAlign: 'center' },
  // Chips
  chip:                 { borderRadius: 15, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  chipText:             { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  // Feature grid
  featureGrid:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  featureChip:          { borderRadius: 13, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 5 },
  featureText:          { fontFamily: 'Inter_500Medium', fontSize: 11 },
  featureChipRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  // Toggle
  toggleRow:            { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 13, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 10 },
  toggleLabel:          { fontFamily: 'Inter_500Medium', fontSize: 13, flex: 1 },
  togglePill:           { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  togglePillText:       { fontFamily: 'Inter_700Bold', fontSize: 11 },
  switchChoice:         { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 15, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12, elevation: 1 },
  switchChoiceCopy:     { flex: 1, gap: 2 },
  switchChoiceTitle:    { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  switchChoiceHint:     { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  switchTrack:          { width: 42, height: 25, borderRadius: 13, padding: 3, justifyContent: 'center' },
  switchKnob:           { width: 19, height: 19, borderRadius: 10 },
  // Media
  photoGrid:            { flexDirection: 'row', gap: 8, height: 168 },
  photoUploadTile:      { width: '38%', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 17, alignItems: 'center', justifyContent: 'center', padding: 7, gap: 5 },
  photoUploadIcon:      { width: 39, height: 39, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  photoUploadTitle:     { fontFamily: 'Inter_600SemiBold', fontSize: 11, textAlign: 'center' },
  photoUploadMeta:      { fontFamily: 'Inter_400Regular', fontSize: 8, lineHeight: 12 },
  photoGridTiles:       { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignContent: 'space-between' },
  photoEmptyTile:       { width: '46%', height: 80, borderWidth: 1, borderStyle: 'dashed', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  photoFilledTile:      { width: '46%', height: 80, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  photoGridImage:       { width: '100%', height: '100%' },
  photoCoverAction:     { position: 'absolute', bottom: 5, left: 5, width: 23, height: 23, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  photoRemoveAction:    { position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  photoCount:           { fontFamily: 'Inter_400Regular', fontSize: 9, marginTop: 6 },
  videoTourRow:         { borderRadius: 15, borderWidth: 1, padding: 11, marginTop: 10 },
  videoSwitch:          { flexShrink: 0 },
  mediaIconWrap:        { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mediaRow:             { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mediaTitle:           { fontFamily: 'Inter_600SemiBold', fontSize: 14, flex: 1 },
  addBtn:               { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  addBtnText:           { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  thumbWrap:            { position: 'relative' },
  thumb:                { width: 88, height: 88, borderRadius: 12 },
  coverBadge:           { position: 'absolute', top: 4, left: 4, backgroundColor: '#001F3FAA', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  coverText:            { fontFamily: 'Inter_700Bold', fontSize: 7, color: '#001F3F' },
  thumbStarBtn:         { position: 'absolute', bottom: 4, left: 4, backgroundColor: '#001F3FAA', borderRadius: 8, padding: 4 },
  thumbRemove:          { position: 'absolute', top: 4, right: 4, backgroundColor: '#001F3FAA', borderRadius: 8, padding: 3 },
  thumbAdd:             { width: 88, height: 88, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
  thumbAddText:         { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  videoCard:            { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, padding: 12 },
  videoName:            { fontFamily: 'Inter_500Medium', fontSize: 13, flex: 1 },
  // Description
  textAreaWrap:         { borderRadius: 13, borderWidth: 1, overflow: 'hidden', marginBottom: 4 },
  textArea:             { fontFamily: 'Inter_400Regular', fontSize: 12, padding: 12, minHeight: 88 },
  charCount:            { fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'right', paddingRight: 12, paddingBottom: 8 },
  // Contact
  contactCard:          { borderRadius: 16, padding: 14, gap: 10 },
  contactRow:           { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contactLabel:         { fontFamily: 'Inter_400Regular', fontSize: 12, width: 44 },
  contactValue:         { fontFamily: 'Inter_600SemiBold', fontSize: 13, flex: 1 },
  privacyNote:          { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: -4, marginBottom: 9 },
  // Preview
  previewCard:          { borderRadius: 20, overflow: 'hidden', marginBottom: 16 },
  previewHeroWrap:      { position: 'relative' },
  previewImage:         { width: '100%', height: 200 },
  previewPhotoCount:    { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 },
  previewPhotoCountText:{ fontFamily: 'Inter_600SemiBold', fontSize: 10, color: '#FFFDF7' },
  previewGallery:       { gap: 8, padding: 10 },
  previewThumbWrap:     { width: 66, height: 52, borderRadius: 9, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', position: 'relative' },
  previewThumb:         { width: '100%', height: '100%' },
  previewCoverMark:     { position: 'absolute', left: 3, bottom: 3, width: 16, height: 16, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  previewImagePlaceholder: { width: '100%', height: 160, alignItems: 'center', justifyContent: 'center', gap: 5 },
  previewEmptyIcon:     { width: 58, height: 58, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  previewBody:          { padding: 16, gap: 8 },
  previewRow:           { flexDirection: 'row', gap: 8 },
  previewTitle:         { fontFamily: 'Inter_700Bold', fontSize: 17, lineHeight: 22 },
  previewPrice:         { fontFamily: 'Inter_700Bold', fontSize: 20 },
  previewMeta:          { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  previewMetaText:      { fontFamily: 'Inter_400Regular', fontSize: 12 },
  previewTag:           { borderRadius: 8, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  previewTagText:       { fontFamily: 'Inter_500Medium', fontSize: 10 },
  previewDesc:          { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  previewDetails:       { borderTopWidth: 1, paddingTop: 14, marginTop: 4 },
  previewDetailsHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  previewDetailsTitle:  { fontFamily: 'Inter_700Bold', fontSize: 13 },
  previewDetailsGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  previewDetailItem:    { width: '47.5%', borderRadius: 10, padding: 9, gap: 3 },
  previewDetailLabel:   { fontFamily: 'Inter_500Medium', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.4 },
  previewDetailValue:   { fontFamily: 'Inter_600SemiBold', fontSize: 11, lineHeight: 15 },
  previewReview:        { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, marginTop: 4 },
  previewReviewText:    { fontFamily: 'Inter_500Medium', fontSize: 11, flex: 1 },
  statusBadge:          { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  statusBadgeText:      { fontFamily: 'Inter_700Bold', fontSize: 9, color: '#FFFDF7' },
  // Submit
  submitSection:        { alignItems: 'center', borderRadius: 20, padding: 19, marginTop: 2, marginBottom: 6 },
  submitIcon:           { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  submitTitle:          { fontFamily: 'Inter_700Bold', fontSize: 18, marginBottom: 6 },
  submitHint:           { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, textAlign: 'center', marginBottom: 16 },
  submitBtn:            { width: '100%', minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  submitBtnText:        { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  submitFootnote:        { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 10 },
  stickyActions:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, elevation: 8 },
  draftButton:          { minHeight: 52, minWidth: 116, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 15, borderWidth: 1, paddingHorizontal: 13 },
  draftButtonText:      { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  stickySubmit:         { minHeight: 52, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 15, paddingHorizontal: 12, elevation: 3 },
  stickySubmitText:     { fontFamily: 'Inter_700Bold', fontSize: 12, textAlign: 'center' },
  consentRow:           { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 18 },
  consentCheck:         { width: 19, height: 19, borderRadius: 5, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  consentText:          { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15, flex: 1 },
  // Hint
  hintBox:              { flexDirection: 'row', gap: 8, alignItems: 'flex-start', borderRadius: 12, padding: 12, marginTop: 6 },
  hintText:             { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15, flex: 1 },
  locationSummary:      { borderRadius: 14, padding: 12, gap: 8, marginTop: 2 },
  locationSummaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  locationSummaryTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  locationSummaryAddress: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  locationSummaryGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  locationSummaryItem:  { width: '47%', gap: 2 },
  locationSummaryLabel: { fontFamily: 'Inter_500Medium', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.5 },
  locationSummaryValue: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  locationSummaryHint:  { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  pinnedMapSection:     { marginTop: 2 },
  pinnedMapHeading:     { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  pinnedMapHeadingText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  // Success
  successIcon:          { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 20 },
  successTitle:         { fontFamily: 'Inter_700Bold', fontSize: 26, textAlign: 'center', marginBottom: 10 },
  successBody:          { fontFamily: 'Inter_400Regular', fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 16 },
  reviewBadge:          { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  reviewText:           { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 0.8 },
  successBtn:           { width: '100%', maxWidth: 320, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 20 },
  successSecondaryBtn:  { width: '100%', maxWidth: 320, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 20, borderWidth: 1 },
  successBtnText:       { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  // Misc
  errorText:            { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#001F3F', marginTop: 2, marginBottom: 6 },
});
